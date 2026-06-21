-- Cloudflare Cron + Queue based social publishing needs a short-lived queued
-- state between "due in the DB" and "being uploaded by a queue consumer".

alter table public.scheduled_posts
  drop constraint if exists scheduled_posts_status_check;

alter table public.scheduled_posts
  add constraint scheduled_posts_status_check
  check (status in ('scheduled', 'queued', 'uploading', 'published', 'failed', 'cancelled'));

alter table public.scheduled_post_targets
  drop constraint if exists scheduled_post_targets_status_check;

alter table public.scheduled_post_targets
  add constraint scheduled_post_targets_status_check
  check (status in ('pending', 'queued', 'uploading', 'scheduled', 'published', 'failed', 'cancelled'));

create index if not exists scheduled_post_targets_status_idx
  on public.scheduled_post_targets (platform, status, updated_at);
