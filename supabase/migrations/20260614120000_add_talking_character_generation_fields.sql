-- Talking Character generations are the third create surface, replacing the
-- old fake-text placeholder while keeping faceless sub-modes separate.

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
    and pg_get_constraintdef(c.oid) ilike '%generator_family%';

  if conname is not null then
    execute format(
      'alter table public.video_generations drop constraint %I',
      conname
    );
  end if;
end $$;

alter table public.video_generations
  add constraint video_generations_generator_family_check
  check (
    generator_family in (
      'faceless',
      'gameplay',
      'fake_text',
      'reddit_text',
      'avatar',
      'talking_character'
    )
  );

alter table public.video_generations
  add column if not exists talking_character_quality text null,
  add column if not exists talking_character_voice_source text null;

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
    and pg_get_constraintdef(c.oid) ilike '%talking_character_quality%';

  if conname is not null then
    execute format(
      'alter table public.video_generations drop constraint %I',
      conname
    );
  end if;
end $$;

alter table public.video_generations
  add constraint video_generations_talking_character_quality_check
  check (
    talking_character_quality is null
    or talking_character_quality in ('high', 'ultra_high')
  );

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
    and pg_get_constraintdef(c.oid) ilike '%talking_character_voice_source%';

  if conname is not null then
    execute format(
      'alter table public.video_generations drop constraint %I',
      conname
    );
  end if;
end $$;

alter table public.video_generations
  add constraint video_generations_talking_character_voice_source_check
  check (
    talking_character_voice_source is null
    or talking_character_voice_source in ('manual', 'video')
  );
