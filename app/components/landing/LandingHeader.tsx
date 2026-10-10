"use client";

import { FullLogo } from "@/app/components/BrandLogo";
import { LoginButton } from "../LoginButton";
import { useSignedIn } from "./use-signed-in";
import { cn } from "@/lib/utils";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const nav = [
  { href: "/videos", label: "Videos" },
  { href: "/tools", label: "Tools" },
  { href: "/blog", label: "Blog" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
] as const;

/** Section pages (/tools, /blog and their children) mark their nav item as current. */
function isCurrent(href: string, pathname: string): boolean {
  return !href.startsWith("/#") && (pathname === href || pathname.startsWith(`${href}/`));
}

export function LandingHeader(): React.ReactElement {
  const pathname = usePathname() ?? "/";
  // Checked in the browser so public pages stay identical for every visitor.
  // Until it's known, the Login button holds its place invisibly (no layout
  // shift, no flash of the wrong button).
  const signedIn = useSignedIn();
  const checking = signedIn === null;
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = (): void => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-colors duration-300",
        scrolled
          ? "border-cv-border bg-cv-bg-deep/80 backdrop-blur-xl"
          : "border-transparent bg-cv-bg-deep/60 backdrop-blur-md",
      )}
    >
      {/* reading progress - CSS scroll timeline, hidden where unsupported */}
      <div
        className="cv-scroll-progress pointer-events-none absolute inset-x-0 bottom-[-1px] h-px bg-cv-accent"
        aria-hidden
      />
      <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        <div className="flex items-center gap-6 lg:gap-9">
          <Link href="/" className="relative -ml-1 flex items-center rounded-lg px-1 py-1">
            <FullLogo variant="header" />
          </Link>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
            {nav.map((item) => {
              const current = isCurrent(item.href, pathname);
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "group/nav relative whitespace-nowrap py-1 text-sm transition-colors hover:text-cv-text-primary",
                    current ? "text-cv-text-primary" : "text-cv-text-secondary",
                  )}
                >
                  {item.label}
                  <span
                    className={cn(
                      "absolute inset-x-0 -bottom-0.5 h-px origin-left bg-cv-text-primary transition-transform duration-slow ease-cv group-hover/nav:scale-x-100",
                      current ? "scale-x-100" : "scale-x-0",
                    )}
                    aria-hidden
                  />
                </a>
              );
            })}
          </nav>
        </div>

        <div className={cn("hidden items-center gap-4 md:flex", checking && "invisible")}>
          {signedIn ? (
            <Link
              href="/dashboard"
              className="inline-flex h-10 items-center justify-center rounded-md bg-cv-accent px-[18px] text-sm font-semibold text-cv-accent-ink transition hover:brightness-[1.08]"
            >
              Go to dashboard
            </Link>
          ) : (
            <>
              <LoginButton className="h-10 w-auto min-w-0 rounded-md border-0 bg-cv-accent px-[18px] text-sm font-semibold text-cv-accent-ink md:w-auto dark:border-0">
                Login
              </LoginButton>
            </>
          )}
        </div>

        <button
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-cv-border text-cv-text-primary md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <div
        id="mobile-nav"
        className={cn(
          "border-t border-cv-border bg-cv-bg-surface md:hidden",
          !open && "hidden",
        )}
      >
        <div className="mx-auto flex max-w-page flex-col gap-1 px-4 py-4 sm:px-6">
          {nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={isCurrent(item.href, pathname) ? "page" : undefined}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary aria-[current=page]:text-cv-text-primary"
              onClick={() => setOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <div className={cn("mt-2 border-t border-cv-border pt-4", checking && "invisible")}>
            {signedIn ? (
              <Link
                href="/dashboard"
                className="flex h-11 w-full items-center justify-center rounded-xl bg-cv-accent text-sm font-semibold text-cv-accent-ink transition hover:brightness-[1.08]"
                onClick={() => setOpen(false)}
              >
                Go to dashboard
              </Link>
            ) : (
              <LoginButton className="h-11 w-full rounded-xl border-0 bg-cv-accent text-sm font-semibold text-cv-accent-ink hover:brightness-[1.08] md:w-full dark:border-0 dark:hover:brightness-[1.08]" />
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
