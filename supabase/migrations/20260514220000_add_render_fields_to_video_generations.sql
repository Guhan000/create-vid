-- Adds the render-side fields: caption style choice, AWS Lambda handle, final
-- MP4 URL. Also expands `current_step` to include 'rendering' (the new step
-- between image generation and the terminal state).

alter table public.video_generations
  add column if not exists caption_style_id text null,
  add column if not exists lambda_render_id text null,
  add column if not exists lambda_bucket_name text null,
  add column if not exists lambda_function_name text null,
  add column if not exists lambda_region text null,
  add column if not exists video_url text null,
  add column if not exists video_object_key text null,
  add column if not exists video_size_bytes bigint null,
  add column if not exists video_duration_secs numeric null;

-- Replace the current_step CHECK to allow 'rendering'. CHECK constraints are
-- not "if-not-exists"-aware, so we drop the auto-named one first if present.
do $$
declare
  conname text;
begin
  select c.conname
    into conname
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  where t.relname = 'video_generations'
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ilike '%current_step%';
  if conname is not null then
    execute format('alter table public.video_generations drop constraint %I', conname);
  end if;
end $$;

alter table public.video_generations
  add constraint video_generations_current_step_check
  check (
    current_step is null
    or current_step in (
      'scripting', 'voicing', 'transcribing', 'imaging', 'rendering'
    )
  );
