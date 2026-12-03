# M2: Studio login (Better Auth on D1)

Email code + Google on the Studio D1 database. Everything here is behind one build flag:

```
NEXT_PUBLIC_AUTH_BACKEND=studio   # Better Auth on D1 (dev only until cutover)
(unset / anything else)           # Supabase, exactly as today (prod)
```

With the flag unset, the app's login, middleware and pages run the Supabase code they run today. The new route `/api/auth/*` and the page `/studio` answer 404.

## What changed

| File | What |
|---|---|
| `lib/auth/backend.ts` | the flag (`isStudioAuth`) |
| `lib/auth/config.ts` | Better Auth:<br>• 6-digit email code: hashed, 10 min, 5 tries<br>• Google, linked by verified email<br>• UUID ids<br>• 30-day sessions with a 5-min cookie cache<br>• telemetry off<br>• new users get an empty credit account (no free tier) |
| `lib/auth/email.ts` | the code email: dark, gold code, text + HTML, no links or images.<br>Sends through the Cloudflare Email binding. In `next dev` without one, it prints the code in the terminal. |
| `lib/auth/server.ts`, `session.ts` | `getAuth()`, `getStudioUser()`, `requireStudioUser()` |
| `lib/auth/middleware.ts` + `middleware.ts` | studio-mode route guard (cookie check, same public/private rules) |
| `app/api/auth/[...all]/route.ts` | Better Auth endpoints (404 when the flag is off) |
| `app/components/StudioLoginForm.tsx` + `LoginPopup.tsx` | in studio mode: email → code → signed in, plus Google. Otherwise the magic-link popup is unchanged. |
| `app/studio/` | placeholder page: your email + Sign out. R1 replaces it with the Studio home. |
| `next.config.ts` | studio mode in `next dev` only: bindings come from `wrangler.studio-dev.jsonc` |
| `scripts/studio/import-users.mjs` | Supabase users → D1 SQL (same UUIDs, offline) |
| `tests/db/auth.test.mjs` | 10 checks (in-memory D1). `npm run test:studio-db` runs them with the M1 tests. |

## Try it locally

1. **Create the local D1 file** (once, and again after new migrations):
   ```
   npm run studio:db:migrate:local
   ```
2. **Add to `.env.local`** (dev only):
   ```
   NEXT_PUBLIC_AUTH_BACKEND=studio
   BETTER_AUTH_URL=http://localhost:3000
   BETTER_AUTH_SECRET=<output of: openssl rand -base64 32>
   ```
3. Run `npm run dev` and open http://localhost:3000.
4. Click **Log in**, enter your email, and press **Send code**.
5. The code prints in the dev-server terminal as `[studio-auth] dev login code for …`. Enter it, and you land on `/studio` showing your email.
6. To go back to normal, remove `NEXT_PUBLIC_AUTH_BACKEND` and restart `npm run dev`.

In studio mode the old dashboard won't load your data, because it still reads Supabase. That's expected: Studio pages replace it from R1.

## Google (optional for local)

1. In Google Cloud → Credentials, open the OAuth client the app uses today (the one in Supabase → Auth → Google).
2. Add the redirect URI `http://localhost:3000/api/auth/callback/google`. Add `https://creatvid.com/api/auth/callback/google` at cutover.
3. Add to `.env.local`:
   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   ```

If your email already exists as a user (imported), Google signs you into that same user.

## Real emails (Cloudflare Email Service)

1. Onboard the domain once:
   ```
   npx wrangler email sending enable creatvid.com
   ```
   It adds SPF/DKIM to the Cloudflare DNS zone.
2. To send real codes from local dev:
   - Add `"send_email": [{ "name": "EMAIL", "remote": true }]` to `wrangler.studio-dev.jsonc`.
   - Add `AUTH_EMAIL_FROM=login@creatvid.com` to `.env.local`.
3. The prod Worker gets the same `send_email` binding at cutover, never earlier, and never in `wrangler.jsonc` before then.

## Import users (dev first)

1. In the **dev** Supabase SQL editor, run the query below. Save the single result cell as `tmp/studio-import/users.json` (`tmp/` is git-ignored because it holds emails):
   ```sql
   select json_agg(t) from (
     select u.id, u.email,
            (u.email_confirmed_at is not null) as email_verified,
            coalesce(p.full_name, u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '') as name,
            coalesce(p.avatar_url, u.raw_user_meta_data->>'avatar_url') as image,
            p.current_plan_id, p.current_billing_interval,
            u.created_at, u.updated_at
     from auth.users u left join public.profiles p on p.id = u.id
     where u.deleted_at is null and u.email is not null
     order by u.created_at
   ) t;
   ```
2. Build the SQL:
   ```
   node scripts/studio/import-users.mjs tmp/studio-import/users.json
   ```
3. Load it, locally or into the remote dev D1:
   ```
   npx wrangler d1 execute creatvid-dev --local  --config wrangler.studio-dev.jsonc --file tmp/studio-import/users.sql
   npx wrangler d1 execute creatvid-dev --remote --config wrangler.studio-dev.jsonc --file tmp/studio-import/users.sql
   ```
4. Re-running is safe; rows upsert by id.

## Before prod (tracked for M4)

- **Rate limiting:** a Workers Rate Limiting rule on `/api/auth/email-otp/*` and `/api/auth/sign-in/*`. Better Auth's built-in limiter is per-isolate only.
- **Secrets on the prod Worker:**
  - `BETTER_AUTH_SECRET` (new value, not the dev one)
  - `BETTER_AUTH_URL=https://creatvid.com`
  - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
  - `AUTH_EMAIL_FROM`
- **Final user re-import** at cutover, then flip `NEXT_PUBLIC_AUTH_BACKEND=studio` in the Cloudflare build variables.
- **Not covered by automated tests:** Google sign-in and Google linking to an imported user. Check them by hand in dev.
