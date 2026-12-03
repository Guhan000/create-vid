"use client";

import { useState } from "react";

export function StudioSignOut() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const { authClient } = await import("@/lib/auth/client");
        await authClient.signOut();
        window.location.assign("/");
      }}
      className="h-11 rounded-md border border-cv-border-strong px-5 text-body font-semibold text-cv-text-primary transition-colors duration-fast hover:bg-cv-bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent disabled:opacity-45"
    >
      Sign out
    </button>
  );
}
