-- Add a stable size choice to existing caption JSON without changing user colors.
alter table public.video_generations
  alter column caption_settings set default '{"placement":"bottom","size":"standard","textColor":"#FFFFFF","backgroundColor":"#111827"}'::jsonb;

update public.video_generations
set caption_settings = jsonb_set(caption_settings, '{size}', '"standard"'::jsonb, true)
where not (caption_settings ? 'size');
