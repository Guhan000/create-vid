// Bundle entry for tests/cf-migration/d1-rest-parity.test.mjs: every lib/db module, the D1 backend,
// and supabase-js (the client both backends sit behind).
export * as affiliate from "../../lib/db/affiliate";
export * as assetReviews from "../../lib/db/asset-reviews";
export * as billing from "../../lib/db/billing";
export * as credits from "../../lib/db/credits";
export * as productReferences from "../../lib/db/product-references";
export * as profiles from "../../lib/db/profiles";
export * as rateLimits from "../../lib/db/rate-limits";
export * as scheduledPosts from "../../lib/db/scheduled-posts";
export * as socialAccounts from "../../lib/db/social-accounts";
export * as videoGenerations from "../../lib/db/video-generations";
export * as videoJobs from "../../lib/db/video-jobs";
export * as d1 from "../../lib/db/d1";
export { createClient } from "@supabase/supabase-js";
