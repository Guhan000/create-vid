"use client";

import { FullLogo } from "@/app/components/BrandLogo";
import { LoginButton } from "../LoginButton";
import type { LandingUser } from "./CreatVidLanding";
import { cn } from "@/lib/utils";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

const nav = [
  { href: "#features", label: "Product" },
  { href: "#styles", label: "Styles" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
] as const;

export function LandingHeader({
  user,
}: {
  user: LandingUser;
}): React.ReactElement {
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
      {/* reading progress — CSS scroll timeline, hidden where unsupported */}
      <div
        className="cv-scroll-progress pointer-events-none absolute inset-x-0 bottom-[-1px] h-px bg-cv-accent"
        aria-hidden
      />
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        <div className="flex items-center gap-6 lg:gap-9">
          <Link href="/" className="relative flex items-center rounded-lg px-1 py-1">
            <FullLogo variant="header" />
          </Link>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
            {nav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="group/nav relative py-1 text-sm text-cv-text-secondary transition-colors hover:text-cv-text-primary"
              >
                {item.label}
                <span
                  className="absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-cv-text-primary transition-transform duration-slow ease-cv group-hover/nav:scale-x-100"
                  aria-hidden
                />
              </a>
            ))}
          </nav>
        </div>

        <div className="hidden items-center gap-4 md:flex">
          {user ? (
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
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 sm:px-6">
          {nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary"
              onClick={() => setOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <div className="mt-2 border-t border-cv-border pt-4">
            {user ? (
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
