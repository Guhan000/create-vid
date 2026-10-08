-- Fixed-window rate limits for the public free tools (/tools/*) that call an
-- LLM. The API route consumes several buckets at once (per visitor per few
-- minutes, per visitor per day, all visitors per day); a request is admitted
-- only if every bucket has room, and only admitted requests are counted, so a
-- blocked visitor can't burn through the shared daily budget by retrying.
-- Bucket keys hold a salted hash of the visitor's IP, never the IP itself.
begin;
set local lock_timeout = '5s';

create table if not exists public.tool_rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 0 check (hits >= 0),
  primary key (bucket, window_start)
);

create index if not exists tool_rate_limits_window_start_idx
  on public.tool_rate_limits (window_start);

alter table public.tool_rate_limits enable row level security;
-- No policies: only the service role (which bypasses RLS) reads or writes it.
revoke all on public.tool_rate_limits from public, anon, authenticated;
grant all on public.tool_rate_limits to service_role;

-- p_buckets: [{ "key": text, "limit": int, "window_seconds": int }, ...]
-- Callers must always pass buckets in the same order (row locks are taken in
-- that order). Returns { allowed, retry_after_seconds, remaining }.
create or replace function public.consume_tool_rate_limits(p_buckets jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b jsonb;
  v_key text;
  v_limit integer;
  v_window integer;
  v_start timestamptz;
  v_hits integer;
  v_allowed boolean := true;
  v_retry integer := 0;
  v_remaining integer := null;
  v_now timestamptz := now();
begin
  if jsonb_typeof(p_buckets) <> 'array' or jsonb_array_length(p_buckets) = 0 then
    raise exception 'p_buckets must be a non-empty array';
  end if;

  -- Pass 1: make sure each current window row exists, lock it and check room.
  for b in select value from jsonb_array_elements(p_buckets) loop
    v_key := b->>'key';
    v_limit := (b->>'limit')::integer;
    v_window := (b->>'window_seconds')::integer;
    if v_key is null or v_limit is null or v_window is null or v_limit < 1 or v_window < 1 then
      raise exception 'invalid bucket %', b;
    end if;
    v_start := to_timestamp(floor(extract(epoch from v_now) / v_window) * v_window);

    insert into public.tool_rate_limits (bucket, window_start, hits)
    values (v_key, v_start, 0)
    on conflict (bucket, window_start) do nothing;

    select hits into v_hits
    from public.tool_rate_limits
    where bucket = v_key and window_start = v_start
    for update;

    if v_hits >= v_limit then
      v_allowed := false;
      v_retry := greatest(v_retry, ceil(extract(epoch from (v_start + make_interval(secs => v_window) - v_now)))::integer);
    end if;
    v_remaining := least(coalesce(v_remaining, v_limit - v_hits), v_limit - v_hits);
  end loop;

  -- Pass 2: count the request only when every bucket admitted it.
  if v_allowed then
    for b in select value from jsonb_array_elements(p_buckets) loop
      v_window := (b->>'window_seconds')::integer;
      update public.tool_rate_limits
      set hits = hits + 1
      where bucket = b->>'key'
        and window_start = to_timestamp(floor(extract(epoch from v_now) / v_window) * v_window);
    end loop;
    v_remaining := v_remaining - 1;
  end if;

  -- Old windows are useless; sweep them now and then instead of on a cron.
  if random() < 0.02 then
    delete from public.tool_rate_limits where window_start < v_now - interval '2 days';
  end if;

  return jsonb_build_object(
    'allowed', v_allowed,
    'retry_after_seconds', v_retry,
    'remaining', greatest(coalesce(v_remaining, 0), 0)
  );
end;
$$;

revoke all on function public.consume_tool_rate_limits(jsonb) from public, anon, authenticated;
grant execute on function public.consume_tool_rate_limits(jsonb) to service_role;

commit;
