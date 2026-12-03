import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Studio D1 (M1): app code reaches the database only through the
  // owner-scoped `@/lib/db` (replaces Supabase RLS). Raw clients stay in
  // lib/db, billing, workers and scripts.
  {
    files: ["app/**", "components/**", "lib/studio/**"],
    rules: {
      "no-restricted-imports": ["error", {
        paths: [
          { name: "drizzle-orm/d1", message: "Use userDb() from @/lib/db (owner-scoped)." },
          { name: "@/lib/db/client", message: "Use userDb() from @/lib/db (owner-scoped)." },
          { name: "@/lib/db/system", message: "Unscoped DB access is for webhooks, cron and the credit ledger only." },
        ],
      }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    ".wrangler/**",
    ".open-next/**",
    "next-env.d.ts",
    "worker-configuration.d.ts",
  ]),
]);

export default eslintConfig;
