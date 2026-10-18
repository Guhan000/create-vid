-- Additive opt-in editing/rollout data; legacy generations remain nullable.
alter table public.video_generations
  add column edit_decision_list jsonb,
  add column script_rollout jsonb;

alter table public.video_generations
  drop constraint video_generations_production_plan_check,
  drop constraint video_generations_visual_anchor_check,
  add constraint video_generations_production_plan_check check (production_plan is null or (
    jsonb_typeof(production_plan) = 'object'
    and (production_plan @> '{"version":1}' or production_plan @> '{"version":2}')
  )),
  add constraint video_generations_visual_anchor_check check (visual_anchor is null or (
    visual_anchor @> '{"version":1}' and jsonb_typeof(visual_anchor->'image') is not distinct from 'object'
    and coalesce(visual_anchor->>'reviewStatus' in ('pending', 'approved'), false)
    and (visual_anchor->>'reviewStatus' <> 'approved' or coalesce(visual_anchor->'image'->'qualityReview'->>'status' = 'approved', false))
  )),
  add constraint video_generations_edits_check check (edit_decision_list is null or (
    edit_decision_list @> '{"version":1,"fps":30}' and jsonb_typeof(edit_decision_list->'shots') is not distinct from 'array'
  )),
  add constraint video_generations_rollout_check check (script_rollout is null or (
    script_rollout @> '{"version":1}' and coalesce(script_rollout->>'cohort' in ('control','candidate','shadow'), false)
  ));

create table public.video_asset_reviews (
  generation_id uuid not null references public.video_generations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  asset_id text not null,
  scene_index integer not null check (scene_index > 0),
  asset_url text not null,
  review jsonb not null check (review @> '{"version":1}' and coalesce(review->>'status' in ('approved','rejected'), false)),
  created_at timestamptz not null default now(),
  primary key (generation_id, asset_id)
);
create index video_asset_reviews_user_id_idx on public.video_asset_reviews(user_id);
alter table public.video_asset_reviews enable row level security;
create policy "Owners read video asset reviews" on public.video_asset_reviews for select to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.video_generations g where g.id = generation_id and g.user_id = (select auth.uid())
  ));
-- Writes are exclusively through the trusted workflow service role.
grant select on public.video_asset_reviews to authenticated;
grant all on public.video_asset_reviews to service_role;
comment on column public.video_generations.production_plan is 'Versioned story/beat/shot intent. v2 is resolved into edit_decision_list after transcription.';
comment on column public.video_generations.edit_decision_list is 'Word-safe, source-audio-timebase shot edits. Never speed narration to force requested runtime.';
