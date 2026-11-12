"use client";

import { captureEvent } from "@/lib/analytics/track";
import { useEffect } from "react";

// Speed measurement (perf plan P0). PostHog's web vitals report LCP/FCP/INP/CLS
// values only. This adds, once per full page load, where the load time went
// (redirects, server response, edge cache and Worker cold start) and which
// element was the LCP and which one shifted the layout most. It only observes:
// nothing here changes the page, and every step is wrapped so it can't throw.
// In-app navigations are timed by NavigationTiming instead.

type LcpEntry = PerformanceEntry & { element?: Element | null; url?: string; size?: number };
type ShiftSource = { node?: Node | null; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly };
type ShiftEntry = PerformanceEntry & { value: number; hadRecentInput: boolean; sources?: ShiftSource[] };
type NavEntry = PerformanceNavigationTiming & { activationStart?: number };
type Props = Record<string, string | number | boolean>;

const ms = (value: number): number => Math.max(0, Math.round(value));

/** Short CSS-like path for an element, e.g. `section.relative > div > img`. */
function describe(element: Element | null | undefined): string | null {
  if (!element) return null;
  const parts: string[] = [];
  let node: Element | null = element;
  for (let depth = 0; node && depth < 4 && node !== document.body; depth += 1) {
    let part = node.tagName.toLowerCase();
    if (node.id) {
      part += `#${node.id}`;
    } else {
      // Skip Tailwind variants/arbitrary values (hover:x, w-[3px]) that make the path unreadable.
      const classes = Array.from(node.classList).filter((c) => !/[:[\]/]/.test(c)).slice(0, 2);
      if (classes.length) part += `.${classes.join(".")}`;
    }
    parts.unshift(part);
    node = node.parentElement;
  }
  return parts.join(" > ").slice(0, 200);
}

/** host + path of a media URL (no query string). */
function mediaUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url, window.location.href);
    return `${parsed.host}${parsed.pathname}`.slice(0, 200);
  } catch {
    return null;
  }
}

/** The element that moved the largest area in one layout shift. */
function largestShiftSource(entry: ShiftEntry): Element | null {
  let best: Element | null = null;
  let bestArea = -1;
  for (const source of entry.sources ?? []) {
    const element = source.node instanceof Element ? source.node : source.node?.parentElement ?? null;
    const area = Math.max(
      source.currentRect.width * source.currentRect.height,
      source.previousRect.width * source.previousRect.height,
    );
    if (element && area > bestArea) {
      best = element;
      bestArea = area;
    }
  }
  return best;
}

function startPageLoadTiming(): () => void {
  const landingPath = window.location.pathname;
  const state = {
    lcp: null as { at: number; element: string | null; url: string | null; size: number | null; rawUrl?: string } | null,
    clsTotal: 0,
    topShift: null as { value: number; at: number; element: string | null } | null,
  };

  const watchers: { observer: PerformanceObserver; handle: (entries: PerformanceEntry[]) => void }[] = [];
  const watch = (type: string, handle: (entries: PerformanceEntry[]) => void): void => {
    try {
      const observer = new PerformanceObserver((list) => handle(list.getEntries()));
      observer.observe({ type, buffered: true });
      watchers.push({ observer, handle });
    } catch {
      // Entry type not supported (Safari and Firefox have no layout-shift).
    }
  };

  // Elements are described as entries arrive, while they are still in the page.
  watch("largest-contentful-paint", (entries) => {
    const last = entries[entries.length - 1] as LcpEntry | undefined;
    if (!last) return;
    state.lcp = {
      at: last.startTime,
      element: describe(last.element),
      url: mediaUrl(last.url),
      size: typeof last.size === "number" ? last.size : null,
      rawUrl: last.url || undefined,
    };
  });
  watch("layout-shift", (entries) => {
    for (const entry of entries as ShiftEntry[]) {
      if (entry.hadRecentInput) continue;
      state.clsTotal += entry.value;
      if (!state.topShift || entry.value > state.topShift.value) {
        state.topShift = { value: entry.value, at: entry.startTime, element: describe(largestShiftSource(entry)) };
      }
    }
  });

  const buildProps = (): Props => {
    const props: Props = {
      landing_path: landingPath,
      soft_navigated: window.location.pathname !== landingPath,
    };
    const nav = performance.getEntriesByType("navigation")[0] as NavEntry | undefined;
    const activation = nav?.activationStart ?? 0;
    if (nav) {
      props.nav_type = nav.type;
      // Same-origin redirects only; the browser reports 0 when any hop was cross-origin.
      props.redirect_count = nav.redirectCount;
      props.redirect_ms = ms(nav.redirectEnd - nav.redirectStart);
      props.dns_ms = ms(nav.domainLookupEnd - nav.domainLookupStart);
      props.connect_ms = ms(nav.connectEnd - nav.connectStart);
      props.ttfb_ms = ms(nav.responseStart - activation);
      props.server_wait_ms = ms(nav.responseStart - nav.requestStart);
      props.html_download_ms = ms(nav.responseEnd - nav.responseStart);
      props.dom_interactive_ms = ms(nav.domInteractive - activation);
      props.dom_content_loaded_ms = ms(nav.domContentLoadedEventEnd - activation);
      if (nav.loadEventEnd > 0) props.load_ms = ms(nav.loadEventEnd - activation);
      if (nav.transferSize > 0) props.html_transfer_kb = Math.round(nav.transferSize / 1024);
      // Set by workers/page-cache.ts on prerendered public pages.
      for (const timing of nav.serverTiming ?? []) {
        if (timing.name === "edge" && timing.description) props.edge_cache = timing.description;
        if (timing.name === "isolate" && timing.description) props.isolate = timing.description;
      }
    }
    const fcp = performance.getEntriesByName("first-contentful-paint")[0];
    if (fcp) props.fcp_ms = ms(fcp.startTime - activation);

    const { lcp, topShift } = state;
    if (lcp) {
      props.lcp_ms = ms(lcp.at - activation);
      if (lcp.element) props.lcp_element = lcp.element;
      if (lcp.url) props.lcp_url = lcp.url;
      if (lcp.size !== null) props.lcp_size = Math.round(lcp.size);
      const resource = lcp.rawUrl
        ? (performance.getEntriesByName(lcp.rawUrl, "resource")[0] as PerformanceResourceTiming | undefined)
        : undefined;
      if (resource) {
        props.lcp_resource_start_ms = ms(resource.startTime - activation);
        props.lcp_resource_load_ms = ms(resource.responseEnd - resource.startTime);
      }
    }
    props.cls_total = Math.round(state.clsTotal * 10_000) / 10_000;
    if (topShift) {
      props.cls_top_value = Math.round(topShift.value * 10_000) / 10_000;
      props.cls_top_at_ms = ms(topShift.at - activation);
      if (topShift.element) props.cls_top_element = topShift.element;
    }
    const connection = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
    if (connection?.effectiveType) props.connection = connection.effectiveType;
    return props;
  };

  let sent = false;
  const send = (): void => {
    if (sent) return;
    sent = true;
    try {
      for (const { observer, handle } of watchers) handle(observer.takeRecords());
      captureEvent("page_load_timing", buildProps());
    } catch {
      // Measurement must never affect the page.
    }
  };
  // First time the page is hidden (tab switch, app switch, close): CLS and LCP are final by then.
  const onVisibilityChange = (): void => {
    if (document.visibilityState === "hidden") send();
  };
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("pagehide", send);

  return () => {
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("pagehide", send);
    for (const { observer } of watchers) observer.disconnect();
  };
}

/** Sends `page_load_timing` once per full page load. Renders nothing. */
export function PageLoadTiming(): null {
  useEffect(() => {
    if (typeof PerformanceObserver !== "function") return undefined;
    try {
      return startPageLoadTiming();
    } catch {
      return undefined;
    }
  }, []);
  return null;
}
