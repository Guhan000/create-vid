"use client";

import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const DEFAULT_REDIRECT = "/dashboard";

export default function VerifyEmailPage(): React.ReactElement {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    const supabase = createClient();
    async function load(): Promise<void> {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.replace("/");
        return;
      }

      setEmail(user.email ?? null);
      if (user.email_confirmed_at) {
        router.replace(DEFAULT_REDIRECT);
        return;
      }
      setLoading(false);
    }

    load();
  }, [router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((value) => (value > 0 ? value - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function resendLink(): Promise<void> {
    if (!email || cooldown > 0) return;
    setSending(true);
    setMessage(null);
    setError(null);
    const supabase = createClient();
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(DEFAULT_REDIRECT)}`,
      },
    });
    if (otpError) {
      setError(otpError.message);
      setSending(false);
      return;
    }
    setCooldown(30);
    setMessage("Verification link sent. Please check your inbox.");
    setSending(false);
  }

  async function handleLogout(): Promise<void> {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-cv-bg-deep px-6 text-cv-text-primary">
        <p role="status" className="text-body text-cv-text-secondary">Loading...</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-cv-bg-deep px-6 text-cv-text-primary">
      <div className="w-full max-w-[440px] rounded-xl border border-cv-border-strong bg-cv-bg-elevated p-6 shadow-modal sm:p-8">
        <h1 className="font-display text-page-title font-semibold tracking-[-0.02em]">
          Verify your email
        </h1>
        <p className="mt-2 text-body text-cv-text-secondary">
          {email
            ? `We sent a magic link to ${email}. Open it to finish login.`
            : "We sent a magic link to your email. Open it to finish login."}
        </p>

        {message && (
          <p role="status" className="mt-4 rounded-lg border border-cv-success/30 bg-cv-success/8 px-3 py-2 text-body text-cv-success">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-lg border border-cv-danger/30 bg-cv-danger/8 px-3 py-2 text-body text-cv-danger">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={resendLink}
          disabled={sending || cooldown > 0 || !email}
          className="mt-6 h-11 w-full rounded-md bg-cv-accent px-4 text-body font-semibold text-cv-accent-ink transition-colors duration-fast hover:bg-cv-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-elevated disabled:cursor-not-allowed disabled:opacity-45"
        >
          {sending ? "Sending..." : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend verification link"}
        </button>

        <div className="mt-4 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="rounded-xs text-label text-cv-text-secondary transition-colors hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
          >
            Back to home
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-xs text-label font-medium text-cv-text-primary underline underline-offset-2 transition-colors hover:text-cv-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
          >
            Use another email
          </button>
        </div>
      </div>
    </main>
  );
}
