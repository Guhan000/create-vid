-- Additive metadata only; existing scene JSON and render contracts are unchanged.
alter table public.video_generations
  add column narration_locale text not null default 'en-US',
  add column script_model text,
  add column production_plan jsonb,
  add column planning_status text;

alter table public.video_generations
  add constraint video_generations_narration_locale_check
    check (length(narration_locale) between 2 and 80),
  add constraint video_generations_planning_status_check
    check (planning_status in ('completed', 'failed')),
  add constraint video_generations_production_plan_check
    check (production_plan is null or (
      jsonb_typeof(production_plan) = 'object'
      and production_plan @> '{"version":1}'::jsonb
    )),
  add constraint video_generations_planning_result_check
    check ((planning_status is not distinct from 'completed' and production_plan is not null)
      or (planning_status is distinct from 'completed' and production_plan is null));

comment on column public.video_generations.production_plan is
  'Versioned shadow story/beat/shot plan. Timing estimates are not audio timestamps. Not consumed by rendering.';
