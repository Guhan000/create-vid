CREATE TABLE `account` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `account_user_idx` ON `account` (`user_id`);--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token` text NOT NULL,
	`expires_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE INDEX `session_user_idx` ON `session` (`user_id`);--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`current_plan_id` text,
	`current_billing_interval` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	CONSTRAINT "user_billing_interval_check" CHECK("user"."current_billing_interval" is null or "user"."current_billing_interval" in ('monthly', 'yearly'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE TABLE `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer,
	`updated_at` integer
);
--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);--> statement-breakpoint
CREATE TABLE `billing_checkout_attempts` (
	`provider` text NOT NULL,
	`user_id` text NOT NULL,
	`request_id` text NOT NULL,
	`product_id` text NOT NULL,
	`session_id` text,
	`checkout_url` text,
	`expires_at` text NOT NULL,
	PRIMARY KEY(`provider`, `user_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `billing_customers` (
	`provider` text NOT NULL,
	`user_id` text NOT NULL,
	`customer_id` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	PRIMARY KEY(`provider`, `user_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `billing_customers_customer_unique` ON `billing_customers` (`provider`,`customer_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `billing_customers_triple_unique` ON `billing_customers` (`provider`,`user_id`,`customer_id`);--> statement-breakpoint
CREATE TABLE `billing_paid_terms` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`provider` text NOT NULL,
	`payment_reference` text NOT NULL,
	`plan_id` text NOT NULL,
	`billing_interval` text NOT NULL,
	`starts_at` text NOT NULL,
	`ends_at` text NOT NULL,
	`monthly_credits` integer NOT NULL,
	`credit_schedule` text DEFAULT 'monthly' NOT NULL,
	`revoked_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "billing_paid_terms_interval_check" CHECK("billing_paid_terms"."billing_interval" is null or "billing_paid_terms"."billing_interval" in ('monthly', 'yearly')),
	CONSTRAINT "billing_paid_terms_range_check" CHECK("billing_paid_terms"."ends_at" > "billing_paid_terms"."starts_at"),
	CONSTRAINT "billing_paid_terms_credits_check" CHECK("billing_paid_terms"."monthly_credits" > 0),
	CONSTRAINT "billing_paid_terms_schedule_check" CHECK("billing_paid_terms"."credit_schedule" in ('monthly', 'upfront'))
);
--> statement-breakpoint
CREATE INDEX `billing_paid_terms_user_idx` ON `billing_paid_terms` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `billing_paid_terms_ref_unique` ON `billing_paid_terms` (`provider`,`payment_reference`);--> statement-breakpoint
CREATE TABLE `billing_payment_reversals` (
	`provider` text NOT NULL,
	`payment_id` text NOT NULL,
	`reason` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	PRIMARY KEY(`provider`, `payment_id`)
);
--> statement-breakpoint
CREATE TABLE `billing_plan_changes` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`subscription_id` text NOT NULL,
	`user_id` text NOT NULL,
	`term_id` text NOT NULL,
	`from_plan_id` text NOT NULL,
	`to_plan_id` text NOT NULL,
	`product_id` text NOT NULL,
	`billing_interval` text NOT NULL,
	`amount` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`payment_id` text,
	`payment_url` text,
	`provider_period_start` text,
	`provider_period_end` text,
	`expires_at` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`applied_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`term_id`) REFERENCES `billing_paid_terms`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`provider`,`subscription_id`) REFERENCES `billing_subscriptions`(`provider`,`subscription_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "billing_plan_changes_interval_check" CHECK("billing_plan_changes"."billing_interval" is null or "billing_plan_changes"."billing_interval" in ('monthly', 'yearly')),
	CONSTRAINT "billing_plan_changes_amount_check" CHECK("billing_plan_changes"."amount" > 0),
	CONSTRAINT "billing_plan_changes_status_check" CHECK("billing_plan_changes"."status" in ('pending', 'applied', 'closed'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `billing_plan_changes_payment_unique` ON `billing_plan_changes` (`provider`,`payment_id`);--> statement-breakpoint
CREATE TABLE `billing_subscriptions` (
	`provider` text NOT NULL,
	`subscription_id` text NOT NULL,
	`user_id` text NOT NULL,
	`customer_id` text NOT NULL,
	`product_id` text NOT NULL,
	`plan_id` text,
	`billing_interval` text,
	`status` text NOT NULL,
	`cancel_at_period_end` integer DEFAULT false NOT NULL,
	`period_start` text NOT NULL,
	`period_end` text NOT NULL,
	`last_paid_at` text,
	`last_failed_at` text,
	`observed_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	PRIMARY KEY(`provider`, `subscription_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`provider`,`user_id`,`customer_id`) REFERENCES `billing_customers`(`provider`,`user_id`,`customer_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "billing_subscriptions_interval_check" CHECK("billing_subscriptions"."billing_interval" is null or "billing_subscriptions"."billing_interval" in ('monthly', 'yearly'))
);
--> statement-breakpoint
CREATE INDEX `billing_subscriptions_user_idx` ON `billing_subscriptions` (`user_id`);--> statement-breakpoint
CREATE TABLE `billing_topups` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`user_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`credits` integer NOT NULL,
	`amount_cents` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`session_id` text,
	`checkout_url` text,
	`payment_id` text,
	`clawed_back` integer,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`expires_at` text NOT NULL,
	`granted_at` text,
	`reversed_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "billing_topups_quantity_check" CHECK("billing_topups"."quantity" between 1 and 10),
	CONSTRAINT "billing_topups_credits_check" CHECK("billing_topups"."credits" = "billing_topups"."quantity" * 4000),
	CONSTRAINT "billing_topups_amount_check" CHECK("billing_topups"."amount_cents" = "billing_topups"."quantity" * 5000),
	CONSTRAINT "billing_topups_status_check" CHECK("billing_topups"."status" in ('pending', 'superseded', 'closed', 'granted', 'reversed')),
	CONSTRAINT "billing_topups_clawback_check" CHECK("billing_topups"."clawed_back" is null or "billing_topups"."clawed_back" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `billing_topups_payment_unique` ON `billing_topups` (`provider`,`payment_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `billing_topups_session_unique` ON `billing_topups` (`provider`,`session_id`);--> statement-breakpoint
CREATE TABLE `billing_webhook_events` (
	`provider` text NOT NULL,
	`event_id` text NOT NULL,
	`event_type` text NOT NULL,
	`processed_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	PRIMARY KEY(`provider`, `event_id`)
);
--> statement-breakpoint
CREATE TABLE `credit_accounts` (
	`user_id` text PRIMARY KEY NOT NULL,
	`balance` integer DEFAULT 0 NOT NULL,
	`subscription_balance` integer DEFAULT 0 NOT NULL,
	`plan_id` text,
	`billing_interval` text,
	`current_period_started_at` text,
	`current_period_ends_at` text,
	`credit_period_id` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`credit_period_id`) REFERENCES `credit_periods`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "credit_accounts_balance_check" CHECK("credit_accounts"."balance" >= 0),
	CONSTRAINT "credit_accounts_sub_balance_check" CHECK("credit_accounts"."subscription_balance" >= 0 and "credit_accounts"."subscription_balance" <= "credit_accounts"."balance"),
	CONSTRAINT "credit_accounts_interval_check" CHECK("credit_accounts"."billing_interval" is null or "credit_accounts"."billing_interval" in ('monthly', 'yearly'))
);
--> statement-breakpoint
CREATE TABLE `credit_periods` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`term_id` text NOT NULL,
	`starts_at` text NOT NULL,
	`ends_at` text NOT NULL,
	`allowance` integer NOT NULL,
	`granted_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`term_id`) REFERENCES `billing_paid_terms`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "credit_periods_range_check" CHECK("credit_periods"."ends_at" > "credit_periods"."starts_at"),
	CONSTRAINT "credit_periods_allowance_check" CHECK("credit_periods"."allowance" > 0)
);
--> statement-breakpoint
CREATE INDEX `credit_periods_user_idx` ON `credit_periods` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `credit_periods_term_start_unique` ON `credit_periods` (`term_id`,`starts_at`);--> statement-breakpoint
CREATE TABLE `credit_transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`amount` integer NOT NULL,
	`balance_after` integer NOT NULL,
	`type` text NOT NULL,
	`source` text NOT NULL,
	`reference_id` text,
	`charge_state` text,
	`description` text DEFAULT '' NOT NULL,
	`metadata` text DEFAULT '{}' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "credit_transactions_balance_check" CHECK("credit_transactions"."balance_after" >= 0),
	CONSTRAINT "credit_transactions_type_check" CHECK("credit_transactions"."type" in ('grant', 'debit', 'refund', 'adjustment')),
	CONSTRAINT "credit_transactions_charge_check" CHECK("credit_transactions"."charge_state" is null or "credit_transactions"."charge_state" in ('reserved', 'settled', 'refunded'))
);
--> statement-breakpoint
CREATE INDEX `credit_transactions_user_idx` ON `credit_transactions` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `credit_transactions_ref_idx` ON `credit_transactions` (`reference_id`);--> statement-breakpoint
CREATE TABLE `referral_attributions` (
	`user_id` text PRIMARY KEY NOT NULL,
	`provider` text DEFAULT 'affonso' NOT NULL,
	`referral_id` text NOT NULL,
	`source` text NOT NULL,
	`captured_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`signup_reported_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "referral_attributions_provider_check" CHECK("referral_attributions"."provider" in ('affonso')),
	CONSTRAINT "referral_attributions_source_check" CHECK("referral_attributions"."source" in ('signup', 'checkout')),
	CONSTRAINT "referral_attributions_id_check" CHECK(length("referral_attributions"."referral_id") between 1 and 128)
);
--> statement-breakpoint
CREATE TABLE `legacy_videos` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`generator_family` text NOT NULL,
	`video_type` text,
	`title` text DEFAULT '' NOT NULL,
	`prompt` text DEFAULT '' NOT NULL,
	`aspect` text NOT NULL,
	`duration_seconds` integer,
	`video_key` text,
	`thumbnail_key` text,
	`metadata` text DEFAULT '{}' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `legacy_videos_user_idx` ON `legacy_videos` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `scheduled_post_targets` (
	`id` text PRIMARY KEY NOT NULL,
	`scheduled_post_id` text NOT NULL,
	`user_id` text NOT NULL,
	`platform` text NOT NULL,
	`social_account_id` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`external_post_id` text,
	`external_url` text,
	`error_message` text,
	`settings` text DEFAULT '{}' NOT NULL,
	`metadata` text DEFAULT '{}' NOT NULL,
	`attempt_count` integer DEFAULT 0 NOT NULL,
	`last_attempt_at` text,
	`published_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`scheduled_post_id`) REFERENCES `scheduled_posts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`social_account_id`) REFERENCES `social_accounts`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "scheduled_post_targets_platform_check" CHECK("scheduled_post_targets"."platform" in ('youtube', 'instagram', 'facebook', 'threads', 'tiktok', 'x')),
	CONSTRAINT "scheduled_post_targets_status_check" CHECK("scheduled_post_targets"."status" in ('pending', 'queued', 'uploading', 'scheduled', 'published', 'failed', 'cancelled')),
	CONSTRAINT "scheduled_post_targets_attempt_check" CHECK("scheduled_post_targets"."attempt_count" >= 0)
);
--> statement-breakpoint
CREATE INDEX `scheduled_post_targets_post_idx` ON `scheduled_post_targets` (`scheduled_post_id`);--> statement-breakpoint
CREATE INDEX `scheduled_post_targets_user_idx` ON `scheduled_post_targets` (`user_id`);--> statement-breakpoint
CREATE TABLE `scheduled_posts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`legacy_video_id` text,
	`episode_id` text,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`scheduled_at` text NOT NULL,
	`timezone` text DEFAULT 'UTC' NOT NULL,
	`youtube_privacy_status` text DEFAULT 'public' NOT NULL,
	`status` text DEFAULT 'scheduled' NOT NULL,
	`error_message` text,
	`published_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`legacy_video_id`) REFERENCES `legacy_videos`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`episode_id`) REFERENCES `studio_episodes`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "scheduled_posts_one_video_check" CHECK(("scheduled_posts"."legacy_video_id" is null) <> ("scheduled_posts"."episode_id" is null)),
	CONSTRAINT "scheduled_posts_privacy_check" CHECK("scheduled_posts"."youtube_privacy_status" in ('public', 'unlisted', 'private')),
	CONSTRAINT "scheduled_posts_status_check" CHECK("scheduled_posts"."status" in ('scheduled', 'queued', 'uploading', 'published', 'failed', 'cancelled'))
);
--> statement-breakpoint
CREATE INDEX `scheduled_posts_user_idx` ON `scheduled_posts` (`user_id`,`scheduled_at`);--> statement-breakpoint
CREATE INDEX `scheduled_posts_due_idx` ON `scheduled_posts` (`status`,`scheduled_at`);--> statement-breakpoint
CREATE TABLE `social_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`platform` text NOT NULL,
	`platform_account_id` text,
	`display_name` text,
	`access_token_encrypted` text NOT NULL,
	`refresh_token_encrypted` text,
	`expires_at` text,
	`scopes` text DEFAULT '[]' NOT NULL,
	`status` text DEFAULT 'connected' NOT NULL,
	`metadata` text DEFAULT '{}' NOT NULL,
	`last_verified_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "social_accounts_platform_check" CHECK("social_accounts"."platform" in ('youtube', 'instagram', 'facebook', 'threads', 'tiktok', 'x')),
	CONSTRAINT "social_accounts_status_check" CHECK("social_accounts"."status" in ('connected', 'needs_reauth', 'disconnected'))
);
--> statement-breakpoint
CREATE INDEX `social_accounts_user_idx` ON `social_accounts` (`user_id`,`platform`);--> statement-breakpoint
CREATE TABLE `api_keys` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`key_hash` text NOT NULL,
	`prefix` text NOT NULL,
	`last_used_at` text,
	`revoked_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `api_keys_key_hash_unique` ON `api_keys` (`key_hash`);--> statement-breakpoint
CREATE INDEX `api_keys_user_idx` ON `api_keys` (`user_id`);--> statement-breakpoint
CREATE TABLE `custom_voices` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`source` text NOT NULL,
	`provider` text DEFAULT 'elevenlabs' NOT NULL,
	`provider_voice_id` text NOT NULL,
	`preview_key` text,
	`settings` text DEFAULT '{}' NOT NULL,
	`status` text DEFAULT 'ready' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "custom_voices_source_check" CHECK("custom_voices"."source" in ('library', 'designed', 'cloned')),
	CONSTRAINT "custom_voices_status_check" CHECK("custom_voices"."status" in ('pending', 'ready', 'failed', 'deleted'))
);
--> statement-breakpoint
CREATE INDEX `custom_voices_user_idx` ON `custom_voices` (`user_id`);--> statement-breakpoint
CREATE TABLE `mcp_clients` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`client_id` text NOT NULL,
	`client_name` text NOT NULL,
	`scopes` text DEFAULT '[]' NOT NULL,
	`last_used_at` text,
	`revoked_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mcp_clients_user_client_unique` ON `mcp_clients` (`user_id`,`client_id`);--> statement-breakpoint
CREATE TABLE `render_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`render_id` text NOT NULL,
	`shot_version_id` text,
	`provider` text NOT NULL,
	`model` text NOT NULL,
	`external_id` text,
	`status` text DEFAULT 'queued' NOT NULL,
	`attempt` integer DEFAULT 1 NOT NULL,
	`cost_usd` real DEFAULT 0 NOT NULL,
	`request` text DEFAULT '{}' NOT NULL,
	`error` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`render_id`) REFERENCES `renders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`shot_version_id`) REFERENCES `studio_shot_versions`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "render_jobs_status_check" CHECK("render_jobs"."status" in ('queued', 'running', 'succeeded', 'failed', 'cancelled'))
);
--> statement-breakpoint
CREATE INDEX `render_jobs_render_idx` ON `render_jobs` (`render_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `render_jobs_external_unique` ON `render_jobs` (`provider`,`external_id`);--> statement-breakpoint
CREATE TABLE `renders` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`episode_id` text,
	`kind` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`r2_key` text,
	`duration_s` real,
	`credits_reserved` integer DEFAULT 0 NOT NULL,
	`credits_charged` integer DEFAULT 0 NOT NULL,
	`charge_ref` text,
	`error` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`finished_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`episode_id`) REFERENCES `studio_episodes`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "renders_kind_check" CHECK("renders"."kind" in ('shot', 'episode', 'preview', 'longform')),
	CONSTRAINT "renders_status_check" CHECK("renders"."status" in ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
	CONSTRAINT "renders_credits_check" CHECK("renders"."credits_reserved" >= 0 and "renders"."credits_charged" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `renders_charge_ref_unique` ON `renders` (`charge_ref`);--> statement-breakpoint
CREATE INDEX `renders_user_idx` ON `renders` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `studio_cast` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`kind` text DEFAULT 'character' NOT NULL,
	`reference_keys` text DEFAULT '[]' NOT NULL,
	`voice_id` text,
	`notes` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "studio_cast_kind_check" CHECK("studio_cast"."kind" in ('character', 'location', 'product'))
);
--> statement-breakpoint
CREATE INDEX `studio_cast_user_idx` ON `studio_cast` (`user_id`);--> statement-breakpoint
CREATE TABLE `studio_episodes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`number` integer NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`input_mode` text DEFAULT 'idea' NOT NULL,
	`input` text DEFAULT '' NOT NULL,
	`script` text DEFAULT '{}' NOT NULL,
	`target_seconds` integer NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `studio_projects`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "studio_episodes_mode_check" CHECK("studio_episodes"."input_mode" in ('idea', 'script')),
	CONSTRAINT "studio_episodes_seconds_check" CHECK("studio_episodes"."target_seconds" between 5 and 3600),
	CONSTRAINT "studio_episodes_status_check" CHECK("studio_episodes"."status" in ('draft', 'planned', 'rendering', 'ready', 'failed', 'published'))
);
--> statement-breakpoint
CREATE INDEX `studio_episodes_user_idx` ON `studio_episodes` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `studio_episodes_number_unique` ON `studio_episodes` (`project_id`,`number`);--> statement-breakpoint
CREATE TABLE `studio_presets` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`inputs` text DEFAULT '[]' NOT NULL,
	`template` text DEFAULT '{}' NOT NULL,
	`tiers` text DEFAULT '{}' NOT NULL,
	`series_hook` text DEFAULT '{}' NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `studio_presets_slug_unique` ON `studio_presets` (`slug`);--> statement-breakpoint
CREATE TABLE `studio_projects` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`format` text NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`aspect` text DEFAULT '9:16' NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`style_lock` text DEFAULT '{}' NOT NULL,
	`source_preset` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "studio_projects_format_check" CHECK("studio_projects"."format" in ('clip', 'series', 'film', 'longform')),
	CONSTRAINT "studio_projects_aspect_check" CHECK("studio_projects"."aspect" in ('9:16', '16:9', '1:1')),
	CONSTRAINT "studio_projects_status_check" CHECK("studio_projects"."status" in ('draft', 'active', 'archived'))
);
--> statement-breakpoint
CREATE INDEX `studio_projects_user_idx` ON `studio_projects` (`user_id`,`updated_at`);--> statement-breakpoint
CREATE TABLE `studio_release_plan` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`cadence` text DEFAULT 'daily' NOT NULL,
	`time_local` text DEFAULT '19:00' NOT NULL,
	`timezone` text DEFAULT 'America/New_York' NOT NULL,
	`platforms` text DEFAULT '[]' NOT NULL,
	`next_at` text,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `studio_projects`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "studio_release_plan_cadence_check" CHECK("studio_release_plan"."cadence" in ('daily', 'weekdays', 'weekly', 'manual'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `studio_release_plan_project_id_unique` ON `studio_release_plan` (`project_id`);--> statement-breakpoint
CREATE TABLE `studio_series_bible` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`characters` text DEFAULT '[]' NOT NULL,
	`world` text DEFAULT '{}' NOT NULL,
	`plot_so_far` text DEFAULT '' NOT NULL,
	`open_threads` text DEFAULT '[]' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `studio_projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `studio_series_bible_project_id_unique` ON `studio_series_bible` (`project_id`);--> statement-breakpoint
CREATE TABLE `studio_shot_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`shot_id` text NOT NULL,
	`provider` text NOT NULL,
	`model` text NOT NULL,
	`r2_key` text,
	`cost_usd` real DEFAULT 0 NOT NULL,
	`credits` integer DEFAULT 0 NOT NULL,
	`selected` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`shot_id`) REFERENCES `studio_shots`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `studio_shot_versions_shot_idx` ON `studio_shot_versions` (`shot_id`);--> statement-breakpoint
CREATE INDEX `studio_shot_versions_user_idx` ON `studio_shot_versions` (`user_id`);--> statement-breakpoint
CREATE TABLE `studio_shots` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`episode_id` text NOT NULL,
	`position` integer NOT NULL,
	`scene_index` integer DEFAULT 0 NOT NULL,
	`prompt` text DEFAULT '' NOT NULL,
	`dialogue` text DEFAULT '[]' NOT NULL,
	`cast_ids` text DEFAULT '[]' NOT NULL,
	`tier` text DEFAULT 'standard' NOT NULL,
	`model` text,
	`duration_s` real NOT NULL,
	`status` text DEFAULT 'planned' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`episode_id`) REFERENCES `studio_episodes`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "studio_shots_tier_check" CHECK("studio_shots"."tier" in ('draft', 'standard', 'high', 'cinema')),
	CONSTRAINT "studio_shots_status_check" CHECK("studio_shots"."status" in ('planned', 'rendering', 'ready', 'failed')),
	CONSTRAINT "studio_shots_duration_check" CHECK("studio_shots"."duration_s" > 0)
);
--> statement-breakpoint
CREATE INDEX `studio_shots_user_idx` ON `studio_shots` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `studio_shots_position_unique` ON `studio_shots` (`episode_id`,`position`);--> statement-breakpoint
CREATE TABLE `studio_timeline` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`episode_id` text NOT NULL,
	`edl` text DEFAULT '{}' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`episode_id`) REFERENCES `studio_episodes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `studio_timeline_episode_id_unique` ON `studio_timeline` (`episode_id`);