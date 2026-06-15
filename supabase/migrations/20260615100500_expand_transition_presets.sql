-- Expand transition presets for existing Supabase projects that already ran
-- the original transition_preset migration.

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
    and pg_get_constraintdef(c.oid) ilike '%transition_preset%';

  if conname is not null then
    execute format(
      'alter table public.video_generations drop constraint %I',
      conname
    );
  end if;
end $$;

alter table public.video_generations
  add constraint video_generations_transition_preset_check
  check (
    transition_preset is null
    or transition_preset in (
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
