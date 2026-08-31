-- AD4 — one transaction per attempt.
--
-- The attempt insert, the mastery upserts and the review-queue write must not
-- partially apply. The *maths* stays in lib/mastery and lib/srs (AD3 — pure
-- cores, single source of truth); this function only performs the writes the
-- server has already computed, atomically, under the caller's own RLS context.
--
-- `security invoker` is deliberate: user_id comes from auth.uid() inside the
-- function, so a client cannot record an attempt against somebody else.

create function public.record_attempt(
  p_item_id      text,
  p_session_id   uuid,
  p_context      text,
  p_response     jsonb,
  p_correct      boolean,
  p_used_hint    boolean,
  p_time_ms      int,
  p_ai_generated boolean,
  -- [{ "scope": "module", "key": "networking-1", "score": 56.3, "attempts": 4 }, ...]
  p_mastery      jsonb,
  -- { "due_at": "...", "interval_d": 3, "lapses": 0 } | null to remove the row
  p_review       jsonb
)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user    uuid := auth.uid();
  v_attempt bigint;
  v_row     jsonb;
begin
  if v_user is null then
    raise exception 'record_attempt requires an authenticated caller';
  end if;

  insert into attempts (user_id, item_id, session_id, context, response,
                        correct, used_hint, time_ms, ai_generated)
  values (v_user, p_item_id, p_session_id, p_context, p_response,
          p_correct, p_used_hint, p_time_ms, coalesce(p_ai_generated, false))
  returning id into v_attempt;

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

  if p_review is null then
    delete from review_queue where user_id = v_user and item_id = p_item_id;
  else
    insert into review_queue (user_id, item_id, due_at, interval_d, lapses)
    values (v_user,
            p_item_id,
            (p_review ->> 'due_at')::timestamptz,
            (p_review ->> 'interval_d')::int,
            (p_review ->> 'lapses')::int)
    on conflict (user_id, item_id) do update
      set due_at     = excluded.due_at,
          interval_d = excluded.interval_d,
          lapses     = excluded.lapses;
  end if;

  return v_attempt;
end $$;

-- ─────────── nightly maintenance (Vercel cron, §15) ───────────

-- Mastery decay: 1 point per 7 days of inactivity, floored at 20.
-- Mirrors applyDecay() in lib/mastery — keep the two in step.
create function public.apply_mastery_decay()
returns int
language sql
security definer
set search_path = public
as $$
  with decayed as (
    update mastery
       set score = greatest(20, score - floor(extract(epoch from (now() - updated_at)) / 604800))
     where score > 20
       and now() - updated_at >= interval '7 days'
    returning 1
  )
  select count(*)::int from decayed;
$$;

create function public.prune_ai_cache()
returns int
language sql
security definer
set search_path = public
as $$
  with pruned as (
    delete from ai_cache where created_at < now() - interval '30 days' returning 1
  )
  select count(*)::int from pruned;
$$;

revoke execute on function public.apply_mastery_decay() from anon, authenticated;
revoke execute on function public.prune_ai_cache()      from anon, authenticated;
