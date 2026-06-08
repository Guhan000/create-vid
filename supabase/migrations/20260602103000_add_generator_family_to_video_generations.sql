-- Generator family keeps the top-level product surface separate from
-- faceless-only visual sub-modes. `video_type` still represents moving/full AI/
-- stock for faceless generations, while `generator_family` prepares the schema
-- for gameplay, fake-text, reddit-text, and avatar flows later.

alter table public.video_generations
  add column if not exists generator_family text not null default 'faceless';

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
      'avatar'
    )
  );

create index if not exists video_generations_user_family_created_idx
  on public.video_generations (user_id, generator_family, created_at desc);
