/**
 * drizzle-kit config for the Studio D1 schema. Generates SQL only; it never
 * talks to a database. Plain object (no drizzle-kit import) so `next build`
 * type-checking never depends on a dev-only package.
 *
 *   npm run studio:db:generate -- --name <change>
 */
const config = {
  dialect: "sqlite",
  schema: "./lib/db/schema/index.ts",
  out: "./db/migrations",
  casing: "snake_case",
};

export default config;
