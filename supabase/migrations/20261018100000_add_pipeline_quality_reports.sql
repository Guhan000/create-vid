alter table public.video_generations
  add column script_quality_report jsonb,
  add column pre_render_quality_report jsonb,
  add column final_quality_report jsonb,
  add constraint script_quality_report_valid check (script_quality_report is null or (
    script_quality_report @> '{"version":1,"stage":"script"}' and
    jsonb_typeof(script_quality_report->'checks') is not distinct from 'array' and
    coalesce((script_quality_report->>'status') in ('passed','failed','needs_review'), false)
  )),
  add constraint pre_render_quality_report_valid check (pre_render_quality_report is null or (
    pre_render_quality_report @> '{"version":1,"stage":"pre_render"}' and
    jsonb_typeof(pre_render_quality_report->'checks') is not distinct from 'array' and
    coalesce((pre_render_quality_report->>'status') in ('passed','failed','needs_review'), false)
  )),
  add constraint final_quality_report_valid check (final_quality_report is null or (
    final_quality_report @> '{"version":1,"stage":"final"}' and
    jsonb_typeof(final_quality_report->'checks') is not distinct from 'array' and
    coalesce((final_quality_report->>'status') in ('passed','failed','needs_review'), false)
  ));
-- Existing video_generations ownership/RLS policies remain unchanged.
