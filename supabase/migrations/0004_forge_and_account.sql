-- Phase 4 — Forge Mode runs, the anonymous leaderboard, and the account
-- controls the PRD requires (§F5, §F10, §12).

-- ─────────── a run, written once, atomically ───────────

-- A Forge run is created when the learner starts and finalised when they
-- submit or the clock expires. Both paths go through these two functions so
-- the score is only ever written by the server that computed it (AD1).

alter table forge_runs add column if not exists started_at timestamptz not null default now();
alter table forge_runs add column if not exists expired boolean not null default false;

create index if not exists forge_runs_user_created_idx
  on forge_runs (user_id, created_at desc);
create index if not exists forge_runs_challenge_score_idx
  on forge_runs (challenge_id, score desc)
  where completed_at is not null;

create function public.start_forge_run(
  p_challenge_id text,
  p_mode         text,
  p_max_score    int
)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_run  bigint;
begin
  if v_user is null then
    raise exception 'start_forge_run requires an authenticated caller';
  end if;

  insert into forge_runs (user_id, challenge_id, mode, max_score, started_at)
  values (v_user, p_challenge_id, p_mode, p_max_score, now())
  returning id into v_run;

  return v_run;
end $$;

-- Finalises a run and applies the mastery it earned, in one transaction (AD4).
--
-- Idempotent: a run that already has completed_at is left alone, so a double
-- submit — or the timer firing as the learner presses submit — cannot
-- overwrite a score, apply mastery twice, or produce a second leaderboard
-- entry. Forge does not write to `attempts`: an attempt is scoped to a single
-- item and a run is not, so mastery is upserted here directly.
create function public.finish_forge_run(
  p_run_id     bigint,
  p_score      int,
  p_hints_used int,
  p_duration_s int,
  -- [{ "taskId": "t1", "choiceId": "b", "correct": false, "hintLevel": 1 }, ...]
  p_decisions  jsonb,
  p_expired    boolean,
  -- [{ "scope": "domain", "key": "secure", "score": 61.2, "attempts": 3 }, ...]
  p_mastery    jsonb default '[]'::jsonb
)
returns table (id bigint, score int, already_final boolean)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user  uuid := auth.uid();
  v_final timestamptz;
  v_row   jsonb;
begin
  if v_user is null then
    raise exception 'finish_forge_run requires an authenticated caller';
  end if;

  select completed_at into v_final
    from forge_runs
   where forge_runs.id = p_run_id and user_id = v_user
   for update;

  if not found then
    raise exception 'no such run';
  end if;

  if v_final is not null then
    return query
      select forge_runs.id, forge_runs.score, true
        from forge_runs where forge_runs.id = p_run_id;
    return;
  end if;

  update forge_runs
     set score        = p_score,
         hints_used   = p_hints_used,
         duration_s   = p_duration_s,
         decisions    = coalesce(p_decisions, '[]'::jsonb),
         expired      = coalesce(p_expired, false),
         completed_at = now()
   where forge_runs.id = p_run_id;

  for v_row in select * from jsonb_array_elements(coalesce(p_mastery, '[]'::jsonb))
  loop
    insert into mastery (user_id, scope, key, score, attempts, updated_at)
    values (v_user,
            v_row ->> 'scope',
            v_row ->> 'key',
            (v_row ->> 'score')::numeric,
            (v_row ->> 'attempts')::int,
            now())
    on conflict (user_id, scope, key) do update
      set score      = excluded.score,
          attempts   = excluded.attempts,
          updated_at = now();
  end loop;

  return query
    select forge_runs.id, forge_runs.score, false
      from forge_runs where forge_runs.id = p_run_id;
end $$;

-- Abandoned runs — started, never submitted, and older than a day. They cannot
-- be resumed (the clock is long gone) and they would otherwise accumulate one
-- row per closed tab. Called by the nightly cron alongside the other sweeps.
create function public.prune_abandoned_forge_runs()
returns int
language sql
security definer
set search_path = public
as $$
  with pruned as (
    delete from forge_runs
     where completed_at is null
       and started_at < now() - interval '1 day'
    returning 1
  )
  select count(*)::int from pruned;
$$;

revoke execute on function public.prune_abandoned_forge_runs() from anon, authenticated;

-- ─────────── the anonymous leaderboard (§F5, FEATURE_LEADERBOARD) ───────────

-- One row per user per challenge — their best ranked run. No display name, no
-- avatar and no user id leaves the database: the client receives a rank, a
-- score and a duration, and can identify only its own row (§12).
create function public.forge_leaderboard(p_challenge_id text, p_limit int default 20)
returns table (rank bigint, best_score int, duration_s int, is_you boolean)
language sql
security definer
set search_path = public
as $$
  with best as (
    select user_id,
           max(score) as best_score,
           min(duration_s) as duration_s
      from forge_runs
     where challenge_id = p_challenge_id
       and mode = 'ranked'
       and completed_at is not null
     group by user_id
  )
  select rank() over (order by best_score desc, duration_s asc) as rank,
         best_score,
         duration_s,
         user_id = auth.uid() as is_you
    from best
   order by rank asc, duration_s asc
   limit greatest(1, least(coalesce(p_limit, 20), 100));
$$;

-- security definer is required to rank across users; the function returns no
-- identifier for anyone but the caller, so it discloses nothing.
grant execute on function public.forge_leaderboard(text, int) to authenticated;
revoke execute on function public.forge_leaderboard(text, int) from anon;

-- ─────────── data export (§F10) ───────────

-- Everything the app holds about the caller, in one JSON document, assembled
-- under the caller's own RLS context.
create function public.export_my_data()
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'export_my_data requires an authenticated caller';
  end if;

  return jsonb_build_object(
    'exported_at', now(),
    'schema', 'cloudforge/export/1',
    'profile',         (select to_jsonb(p) - 'id' from profiles p where p.id = v_user),
    'lesson_progress', coalesce((select jsonb_agg(to_jsonb(r) - 'user_id') from lesson_progress r where r.user_id = v_user), '[]'::jsonb),
    'attempts',        coalesce((select jsonb_agg(to_jsonb(r) - 'user_id') from attempts r where r.user_id = v_user), '[]'::jsonb),
    'mastery',         coalesce((select jsonb_agg(to_jsonb(r) - 'user_id') from mastery r where r.user_id = v_user), '[]'::jsonb),
    'review_queue',    coalesce((select jsonb_agg(to_jsonb(r) - 'user_id') from review_queue r where r.user_id = v_user), '[]'::jsonb),
    'lab_progress',    coalesce((select jsonb_agg(to_jsonb(r) - 'user_id') from lab_progress r where r.user_id = v_user), '[]'::jsonb),
    'forge_runs',      coalesce((select jsonb_agg(to_jsonb(r) - 'user_id') from forge_runs r where r.user_id = v_user), '[]'::jsonb),
    -- ai_interactions carries no learner content by design (§12): only the
    -- route, a hash of the input and a token count. Exported for completeness.
    'ai_interactions', coalesce((select jsonb_agg(to_jsonb(r) - 'user_id') from ai_interactions r where r.user_id = v_user), '[]'::jsonb)
  );
end $$;

-- ─────────── hard delete (§F10) ───────────

-- Every user table cascades from profiles, which cascades from auth.users, so
-- deleting the auth row removes everything in one statement.
--
-- `security definer` rather than the service role on purpose: §12 reserves the
-- service-role key for scripts/seed-content.ts and the record_attempt path, so
-- no request handler may hold it. This function is the narrowest possible
-- alternative — it deletes exactly one row, chosen by auth.uid(), and takes no
-- argument a caller could point at somebody else.
create function public.delete_my_account()
returns int
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user uuid := auth.uid();
  v_rows int;
begin
  if v_user is null then
    raise exception 'delete_my_account requires an authenticated caller';
  end if;

  delete from auth.users where id = v_user;
  get diagnostics v_rows = row_count;
  return v_rows;
end $$;

grant  execute on function public.delete_my_account() to authenticated;
revoke execute on function public.export_my_data()    from anon;
revoke execute on function public.delete_my_account() from anon;

-- ─────────── per-user AI opt-out (§12) ───────────

-- profiles.settings already exists as a jsonb column; this is the one key the
-- server reads from it. A learner who opts out gets no AI routes at all, which
-- is the same state the whole app runs in when no key is configured — and
-- everything still works, because nothing depends on the AI layer.
comment on column profiles.settings is
  'Learner preferences. Recognised keys: ai_opt_out (boolean).';
