"use client";

import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

/**
 * Studio login (NEXT_PUBLIC_AUTH_BACKEND=studio): email → 6-digit code, or
 * Google. The Better Auth client loads on demand, like the Supabase one.
 */
const loadClient = () => import("@/lib/auth/client").then((m) => m.authClient);
const LOAD_FAILED = "Couldn't start sign-in. Check your connection and try again.";

const inputClass =
  "h-11 w-full rounded-md border border-cv-border bg-cv-bg-deep px-3 text-body-lg text-cv-text-primary outline-none transition-[border-color,box-shadow] duration-fast placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:ring-3 focus:ring-cv-accent/35";
const primaryClass = cn(
  "h-11 w-full rounded-md border-0 bg-cv-accent px-4 text-body font-semibold text-cv-accent-ink transition-colors duration-fast",
  "hover:bg-cv-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-elevated",
  "disabled:cursor-not-allowed disabled:opacity-45",
);

type Props = {
  nextPath: string;
  googleButton: (props: { onClick: () => void; busy: boolean }) => React.ReactNode;
  onMessage: (m: { error?: string | null; notice?: string | null }) => void;
};

export function StudioLoginForm({ nextPath, googleButton, onMessage }: Props): React.ReactElement {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    void loadClient().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => setCooldown((v) => (v > 0 ? v - 1 : 0)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  async function sendCode(): Promise<void> {
    const address = email.trim().toLowerCase();
    if (!address.includes("@")) return onMessage({ error: "Enter a valid email address.", notice: null });
    setBusy(true);
    onMessage({ error: null, notice: null });
    try {
      const client = await loadClient();
      const { error } = await client.emailOtp.sendVerificationOtp({ email: address, type: "sign-in" });
      if (error) return onMessage({ error: error.message ?? "Couldn't send the code. Try again." });
      setStep("code");
      setCode("");
      setCooldown(30);
      onMessage({ notice: `Code sent to ${address}.` });
    } catch {
      onMessage({ error: LOAD_FAILED });
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return onMessage({ error: "Enter the 6-digit code.", notice: null });
    setBusy(true);
    onMessage({ error: null, notice: null });
    try {
      const client = await loadClient();
      const { error } = await client.signIn.emailOtp({ email: email.trim().toLowerCase(), otp: code });
      if (error) {
        setBusy(false);
        return onMessage({ error: "That code didn't work. Check it or send a new one." });
      }
      window.location.assign(nextPath);
    } catch {
      setBusy(false);
      onMessage({ error: LOAD_FAILED });
    }
  }

  async function google(): Promise<void> {
    setGoogleBusy(true);
    onMessage({ error: null, notice: null });
    try {
      const client = await loadClient();
      const { error } = await client.signIn.social({ provider: "google", callbackURL: nextPath });
      if (error) {
        setGoogleBusy(false);
        // "Provider not found": GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET aren't set on the server.
        const notSetUp = /provider not found/i.test(error.message ?? "");
        onMessage({ error: notSetUp ? "Google sign-in isn't set up yet. Use an email code." : "Google sign-in failed. Try again or use an email code." });
      }
    } catch {
      setGoogleBusy(false);
      onMessage({ error: LOAD_FAILED });
    }
  }

  return (
    <>
      {step === "email" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendCode();
          }}
          className="mt-6 space-y-2"
        >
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
            className={inputClass}
          />
          <button type="submit" disabled={busy} className={cn("!mt-3", primaryClass)}>
            {busy ? "Sending code..." : "Send code"}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="mt-6 space-y-2">
          <label htmlFor="otp" className="block text-label font-medium tracking-normal text-cv-text-primary">
            Code
          </label>
          <input
            id="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="123456"
            className={cn(inputClass, "text-center font-mono tracking-[0.4em]")}
          />
          <button type="submit" disabled={busy || code.length !== 6} className={cn("!mt-3", primaryClass)}>
            {busy ? "Signing in..." : "Sign in"}
          </button>
          <div className="flex justify-between pt-1 text-caption">
            <button
              type="button"
              onClick={() => {
                setStep("email");
                onMessage({ error: null, notice: null });
              }}
              className="text-cv-text-secondary underline-offset-2 hover:text-cv-text-primary hover:underline"
            >
              Change email
            </button>
            <button
              type="button"
              disabled={busy || cooldown > 0}
              onClick={() => void sendCode()}
              className="text-cv-text-secondary underline-offset-2 hover:text-cv-text-primary hover:underline disabled:opacity-45"
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
            </button>
          </div>
        </form>
      )}

      <div className="mt-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-cv-border" />
        <span className="text-caption text-cv-text-tertiary">or</span>
        <div className="h-px flex-1 bg-cv-border" />
      </div>

      {googleButton({ onClick: () => void google(), busy: googleBusy })}
    </>
  );
}
