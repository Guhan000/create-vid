-- Moving Image generations can choose the image model quality used for scene
-- generation. The field is nullable because stock/full AI do not use this
-- setting yet.

alter table public.video_generations
  add column if not exists image_quality text null;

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
    and pg_get_constraintdef(c.oid) ilike '%image_quality%';

  if conname is not null then
    execute format(
      'alter table public.video_generations drop constraint %I',
      conname
    );
  end if;
end $$;

alter table public.video_generations
  add constraint video_generations_image_quality_check
  check (
    image_quality is null
    or image_quality in ('low', 'high', 'ultra_high')
  );
