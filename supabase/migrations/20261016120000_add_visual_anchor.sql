-- One durable reference per generation; existing RLS/ownership is unchanged.
alter table public.video_generations add column visual_anchor jsonb;
alter table public.video_generations add constraint video_generations_visual_anchor_check
  check (visual_anchor is null or (
    jsonb_typeof(visual_anchor) = 'object'
    and visual_anchor @> '{"version":1,"reviewStatus":"pending"}'::jsonb
    and jsonb_typeof(visual_anchor -> 'image') is not distinct from 'object'
  ));
comment on column public.video_generations.visual_anchor is
  'Durable Flux 3 scene-one reference; pending review is not an automated visual-quality approval.';
