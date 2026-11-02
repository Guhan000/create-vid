-- Video capacity queue, phase 2 foundation.
--
-- A running generation can now wait at a provider gate (ElevenLabs voice
-- slots first) instead of failing on a rate limit. While it waits:
--   queue_state  = { gate, position, etaSeconds, updatedAt }  (shown in the UI)
--   queued_at    = when the current wait started             (60-min limit)
-- Both are null while the generation works. Nothing writes them yet: the
-- workflow starts using them in a later phase.
--
-- Additive and safe to run more than once: two nullable columns, a shape
-- check, a trigger that clears both when the status leaves 'running', and a
-- partial index for the scheduler's queue-timeout backstop. Existing rows
-- and every current writer are unaffected (they never set these columns).

alter table public.video_generations
  add column if not exists queue_state jsonb null,
  add column if not exists queued_at timestamptz null;

comment on column public.video_generations.queue_state is
  'Capacity queue: where a running generation is waiting ({gate, position, etaSeconds, updatedAt}); null while it works.';
comment on column public.video_generations.queued_at is
  'Capacity queue: when the current wait started; null while the generation works.';

-- Set together or not at all; gate from lib/video-workflow/queue.ts; position >= 1.
alter table public.video_generations
  drop constraint if exists video_generations_queue_state_check;
alter table public.video_generations
  add constraint video_generations_queue_state_check
  check (
    (queue_state is null and queued_at is null)
    or (
      queue_state is not null
      and queued_at is not null
      and jsonb_typeof(queue_state) = 'object'
      and queue_state ->> 'gate' in ('voice', 'transcription', 'media', 'render')
      and jsonb_typeof(queue_state -> 'position') = 'number'
      and (queue_state ->> 'position')::numeric >= 1
    )
  );

-- A finished, failed or never-started generation is never "waiting": clear
-- both columns whenever the status is not 'running', whoever writes the row
-- (markGenerationFailed, the stalled sweep, completion, retries).
create or replace function public.clear_video_generation_queue_state()
returns trigger
language plpgsql
as $$
begin
  if new.status is distinct from 'running' then
    new.queue_state := null;
    new.queued_at := null;
  end if;
  return new;
end;
$$;

revoke execute on function public.clear_video_generation_queue_state() from public, anon, authenticated;

drop trigger if exists video_generations_clear_queue_state on public.video_generations;
create trigger video_generations_clear_queue_state
  before insert or update on public.video_generations
  for each row execute function public.clear_video_generation_queue_state();

-- The scheduler looks for waits older than the limit; only waiting rows are indexed.
create index if not exists video_generations_queued_at_idx
  on public.video_generations (queued_at)
  where queued_at is not null;
