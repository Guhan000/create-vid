"use client";

import { FullLogo } from "./BrandLogo";
import { StudioLoginForm } from "./StudioLoginForm";
import { isStudioAuth, STUDIO_HOME } from "@/lib/auth/backend";
import { loadSupabaseClient, preloadSupabaseClient } from "@/lib/supabase/lazy-client";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/** Only if the on-demand auth client can't download (offline, blocked). */
const LOAD_FAILED_MESSAGE = "Couldn't start sign-in. Check your connection and try again.";

type LoginPopupProps = {
  open: boolean;
  onClose: () => void;
  nextPath?: string;
};

function GoogleMark({ className }: { className?: string }): React.ReactElement {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="20"
      height="20"
      aria-hidden
    >
      <path
        fill="#4285F4" // design-tokens-ignore: Google brand mark
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853" // design-tokens-ignore: Google brand mark
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05" // design-tokens-ignore: Google brand mark
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335" // design-tokens-ignore: Google brand mark
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function LoginPopup({
  open,
  onClose,
  nextPath = "/dashboard",
}: LoginPopupProps): React.ReactElement | null {
  const router = useRouter();
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    // The auth client loads on demand; start fetching it as the dialog opens.
    if (!isStudioAuth) preloadSupabaseClient();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    // lock page scroll behind the dialog
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((value) => (value > 0 ? value - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleGoogleLogin(): Promise<void> {
    setLoadingGoogle(true);
    setError(null);
    setNotice(null);
    let supabase: Awaited<ReturnType<typeof loadSupabaseClient>>;
    try {
      supabase = await loadSupabaseClient();
    } catch {
      setError(LOAD_FAILED_MESSAGE);
      setLoadingGoogle(false);
      return;
    }
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (err) {
      setError(err.message);
      setLoadingGoogle(false);
      return;
    }
    setLoadingGoogle(false);
    onClose();
    router.refresh();
  }

  async function handleEmailMagicLink(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    if (!email.includes("@")) {
      setError("Enter a valid email address.");
      setNotice(null);
      return;
    }
    setSendingEmail(true);
    setError(null);
    setNotice(null);

    let supabase: Awaited<ReturnType<typeof loadSupabaseClient>>;
    try {
      supabase = await loadSupabaseClient();
    } catch {
      setError(LOAD_FAILED_MESSAGE);
      setSendingEmail(false);
      return;
    }
    const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
    const { error: err } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo,
      },
    });

    if (err) {
      setError(err.message);
      setSendingEmail(false);
      return;
    }

    setEmailSent(true);
    setCooldown(30);
    setNotice("Magic link sent. Check your inbox and open the link to continue.");
    setSendingEmail(false);
  }

  if (!open) return null;

  // Portal to <body> so ancestor transforms (reveal animations, hover-lift
  // cards) can't reposition or clip the fixed overlay.
  return createPortal(
    <div
      // Phones: pinned near the top, so the on-screen keyboard or a message
      // appearing after a request can't re-center (shift) the dialog.
      className="cv-animate-overlay-in fixed inset-0 z-modal grid items-start justify-items-center overflow-y-auto bg-cv-backdrop p-4 pt-[12vh] backdrop-blur-[4px] sm:place-items-center sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="cv-animate-dialog-in relative w-full max-w-[400px] rounded-xl border border-cv-border-strong bg-cv-bg-elevated p-6 shadow-modal sm:p-8"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-popup-title"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 inline-flex size-8 items-center justify-center rounded-md text-cv-text-secondary transition-colors duration-fast hover:bg-cv-bg-card hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="pr-8 text-center sm:pr-0">
          <h2
            id="login-popup-title"
            className="flex items-center justify-center gap-1.5 font-display text-xl font-semibold tracking-[-0.02em] text-cv-text-primary"
          >
            <span>Log in to</span> <FullLogo variant="footer" />
          </h2>
          <p className="mx-auto mt-2 max-w-[32ch] text-body text-cv-text-secondary">
            {isStudioAuth
              ? "Continue with Google or an email code."
              : "Continue with Google or a magic link to open your dashboard."}
          </p>
        </div>

        {error !== null && (
          <p
            className="mt-4 rounded-lg border border-cv-danger/30 bg-cv-danger/8 px-3 py-2 text-body text-cv-danger"
            role="alert"
          >
            {error}
          </p>
        )}

        {notice !== null && (
          <p
            className="mt-4 rounded-lg border border-cv-success/30 bg-cv-success/8 px-3 py-2 text-body text-cv-success"
            role="status"
          >
            {notice}
          </p>
        )}

        {isStudioAuth ? (
          <StudioLoginForm
            nextPath={nextPath === "/dashboard" ? STUDIO_HOME : nextPath}
            onMessage={(m) => {
              if (m.error !== undefined) setError(m.error);
              if (m.notice !== undefined) setNotice(m.notice);
            }}
            googleButton={({ onClick, busy }) => (
              <button
                type="button"
                onClick={onClick}
                disabled={busy}
                className={cn(
                  "mt-5 flex h-11 w-full items-center justify-center gap-3 rounded-md border border-cv-border-strong bg-cv-bg-card text-body font-semibold text-cv-text-primary transition-colors duration-fast",
                  "hover:bg-cv-bg-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                  "disabled:cursor-not-allowed disabled:opacity-45",
                )}
              >
                {busy ? (
                  <span className="text-cv-text-secondary">Redirecting…</span>
                ) : (
                  <>
                    <GoogleMark />
                    Continue with Google
                  </>
                )}
              </button>
            )}
          />
        ) : (
          <>
            <form onSubmit={handleEmailMagicLink} className="mt-6 space-y-2">
              <label htmlFor="email" className="block text-label font-medium tracking-normal text-cv-text-primary">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-md border border-cv-border bg-cv-bg-deep px-3 text-body-lg text-cv-text-primary outline-none transition-[border-color,box-shadow] duration-fast placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:ring-3 focus:ring-cv-accent/35"
              />
              <button
                type="submit"
                disabled={sendingEmail || cooldown > 0}
                className={cn(
                  "!mt-3 h-11 w-full rounded-md border-0 bg-cv-accent px-4 text-body font-semibold text-cv-accent-ink transition-colors duration-fast",
                  "hover:bg-cv-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-elevated",
                  "disabled:cursor-not-allowed disabled:opacity-45",
                )}
              >
                {sendingEmail
                  ? "Sending link..."
                  : emailSent && cooldown > 0
                    ? `Resend in ${cooldown}s`
                    : emailSent
                      ? "Resend magic link"
                      : "Send magic link"}
              </button>
            </form>

            <div className="mt-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-cv-border" />
              <span className="text-caption text-cv-text-tertiary">
                or
              </span>
              <div className="h-px flex-1 bg-cv-border" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loadingGoogle}
              className={cn(
                "mt-5 flex h-11 w-full items-center justify-center gap-3 rounded-md border border-cv-border-strong bg-cv-bg-card text-body font-semibold text-cv-text-primary transition-colors duration-fast",
                "hover:bg-cv-bg-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                "disabled:cursor-not-allowed disabled:opacity-45",
              )}
            >
              {loadingGoogle ? (
                <span className="text-cv-text-secondary">Redirecting…</span>
              ) : (
                <>
                  <GoogleMark />
                  Continue with Google
                </>
              )}
            </button>
          </>
        )}

        <p className="mt-5 text-center text-caption text-cv-text-tertiary">
          By continuing, you agree to our{" "}
          <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-cv-text-secondary underline underline-offset-2 hover:text-cv-text-primary">
            Terms of Service
          </a>{" "}
          and{" "}
          <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-cv-text-secondary underline underline-offset-2 hover:text-cv-text-primary">
            Privacy Policy
          </a>
          .
        </p>
      </div>
    </div>,
    document.body,
  );
}
