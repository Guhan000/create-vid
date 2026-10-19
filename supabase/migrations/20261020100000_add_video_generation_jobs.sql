-- Durable ledger of paid external jobs (Replicate predictions, Remotion Lambda
-- renders) started by the video workflow. A retried or resumed workflow step
-- looks its job up here and keeps polling it instead of paying for a duplicate.
create table public.video_generation_jobs (
  generation_id uuid not null references public.video_generations(id) on delete cascade,
  job_key text not null check (char_length(job_key) between 1 and 200),
  provider text not null check (provider in ('replicate', 'remotion_lambda')),
  external_id text not null check (char_length(external_id) between 1 and 300),
  model_id text null,
  data jsonb null,
  created_at timestamptz not null default now(),
  primary key (generation_id, job_key)
);

alter table public.video_generation_jobs enable row level security;
-- No user policies: only the trusted workflow service role reads or writes jobs.
revoke all on public.video_generation_jobs from anon, authenticated;
grant all on public.video_generation_jobs to service_role;

comment on table public.video_generation_jobs is
  'Idempotency ledger for paid provider jobs; resumed workflow steps reuse the recorded job instead of creating a new one.';
