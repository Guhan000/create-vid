-- Video quality pipeline v2, phase 1 foundation.
--
-- pipeline_version: chosen once by the server action at insert time, so
--   in-flight jobs keep their behaviour while v2 is rolled out by flag.
-- provider_cost_usd: measured provider spend (Replicate, ElevenLabs, render)
--   summed when the generation completes. Null until known.
-- transition_sound: user toggle for whoosh/impact SFX on scene transitions.
-- hook_overlay: user toggle for the opening hook title card (faceless modes).
-- transition_preset: now also accepts 'auto' (resolved by the pipeline from
--   the generation mode, and later the genre).

alter table public.video_generations
  add column if not exists pipeline_version smallint not null default 1,
  add column if not exists provider_cost_usd numeric(10, 4),
  add column if not exists transition_sound boolean not null default true,
  add column if not exists hook_overlay boolean not null default true;

alter table public.video_generations
  drop constraint if exists video_generations_pipeline_version_check;
alter table public.video_generations
  add constraint video_generations_pipeline_version_check
  check (pipeline_version in (1, 2));

alter table public.video_generations
  drop constraint if exists video_generations_provider_cost_usd_check;
alter table public.video_generations
  add constraint video_generations_provider_cost_usd_check
  check (provider_cost_usd is null or provider_cost_usd >= 0);

comment on column public.video_generations.pipeline_version is
  'Rendering pipeline generation (1 = legacy, 2 = quality pipeline). Fixed at insert.';
comment on column public.video_generations.provider_cost_usd is
  'Measured provider cost in USD for this generation, summed on completion.';
comment on column public.video_generations.transition_sound is
  'Play transition sound effects between scenes (pipeline v2).';
comment on column public.video_generations.hook_overlay is
  'Show the opening hook title card (pipeline v2, faceless modes).';

do $$
declare
  conname text;
begin
  for conname in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    where t.relname = 'video_generations'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%transition_preset%'
  loop
    execute format(
      'alter table public.video_generations drop constraint %I',
      conname
    );
  end loop;
end $$;

alter table public.video_generations
  add constraint video_generations_transition_preset_check
  check (
    transition_preset is null
    or transition_preset in (
      'auto',
      'off',
      'whip_slide',
      'flash_zoom',
      'cinematic_wipe',
      'dreamy_zoom',
      'film_burn',
      'cross_zoom',
      'ripple_warp'
    )
  );
