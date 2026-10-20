-- The social scheduler's cron runs recoverStaleTargets every minute:
--   status = 'uploading' and (last_attempt_at is null or last_attempt_at < cutoff)
-- The existing status index leads with platform, so this filter scans the
-- whole table. Only targets mid-upload match the predicate, so this partial
-- index stays tiny however many posts are stored. Index only: no data change.
create index if not exists scheduled_post_targets_uploading_idx
  on public.scheduled_post_targets (last_attempt_at)
  where status = 'uploading';
