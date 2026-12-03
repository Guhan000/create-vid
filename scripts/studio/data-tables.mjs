/**
 * Supabase tables copied into Studio D1 (M3d/M4), in insert order (parents
 * first, so D1's foreign keys hold). `order` is the stable sort used when
 * paging the export. Users come separately (auth.users + profiles).
 */
export const DATA_TABLES = [
  { name: "billing_customers", order: "provider,user_id" },
  { name: "billing_paid_terms", order: "id" },
  { name: "credit_periods", order: "id" },
  { name: "credit_accounts", order: "user_id" },
  { name: "credit_transactions", order: "id" },
  { name: "billing_subscriptions", order: "provider,subscription_id" },
  { name: "billing_checkout_attempts", order: "provider,user_id" },
  { name: "billing_plan_changes", order: "id" },
  { name: "billing_webhook_events", order: "provider,event_id" },
  { name: "billing_payment_reversals", order: "provider,payment_id" },
  { name: "billing_topups", order: "id" },
  { name: "referral_attributions", order: "user_id" },
  { name: "social_accounts", order: "id" },
  // Source for legacy_videos; only the columns the Library needs.
  {
    name: "video_generations", order: "id",
    select: "id,user_id,status,generator_family,video_type,title,prompt,aspect,duration_seconds,video_url,video_object_key,video_size_bytes,video_duration_secs,created_at",
  },
  { name: "scheduled_posts", order: "id" },
  { name: "scheduled_post_targets", order: "id" },
];

/** D1 tables the import fills, children first (the order used to clear them). */
export const D1_IMPORT_TABLES_CHILD_FIRST = [
  "scheduled_post_targets", "scheduled_posts", "social_accounts", "legacy_videos", "referral_attributions",
  "billing_topups", "billing_payment_reversals", "billing_webhook_events", "billing_plan_changes",
  "billing_checkout_attempts", "billing_subscriptions", "credit_transactions", "credit_accounts",
  "credit_periods", "billing_paid_terms", "billing_customers",
];
