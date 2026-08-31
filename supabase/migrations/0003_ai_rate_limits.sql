-- AI rate limiting and budget accounting (PRD §12).
--
-- Backed by Postgres rather than a KV store so the whole app has one
-- dependency. The sliding window is approximated by counting rows in
-- ai_interactions, which we already write for every call.

-- Global daily token spend, so the budget ceiling is enforceable without
-- scanning ai_interactions on every request.
create table ai_budget (
  day         date primary key,
  tokens_in   bigint not null default 0,
  tokens_out  bigint not null default 0,
  calls       int not null default 0,
  updated_at  timestamptz not null default now()
);

alter table ai_budget enable row level security;
-- No policies: server-side only, through the functions below.

-- Counts a user's calls to one route inside a sliding window.
create function public.ai_calls_in_window(p_route text, p_window interval)
returns int
language sql
security invoker
set search_path = public
as $$
  select count(*)::int
  from ai_interactions
  where user_id = auth.uid()
    and route = p_route
    and created_at > now() - p_window;
$$;

-- Records an AI call and returns the day's running token total, atomically.
create function public.record_ai_call(
  p_route      text,
  p_input_hash text,
  p_tokens_in  int,
  p_tokens_out int
)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user  uuid := auth.uid();
  v_total bigint;
begin
  if v_user is null then
    raise exception 'record_ai_call requires an authenticated caller';
  end if;

  insert into ai_interactions (user_id, route, input_hash, tokens_in, tokens_out)
  values (v_user, p_route, p_input_hash, p_tokens_in, p_tokens_out);

  insert into ai_budget (day, tokens_in, tokens_out, calls)
  values (current_date, coalesce(p_tokens_in, 0), coalesce(p_tokens_out, 0), 1)
  on conflict (day) do update
    set tokens_in  = ai_budget.tokens_in  + coalesce(p_tokens_in, 0),
        tokens_out = ai_budget.tokens_out + coalesce(p_tokens_out, 0),
        calls      = ai_budget.calls + 1,
        updated_at = now()
  returning tokens_in + tokens_out into v_total;

  return v_total;
end $$;

-- Today's spend, for the pre-flight budget check.
create function public.ai_tokens_today()
returns bigint
language sql
security invoker
set search_path = public
as $$
  select coalesce((select tokens_in + tokens_out from ai_budget where day = current_date), 0);
$$;

-- Let a learner rate an AI response, for content review (§F7).
create function public.rate_ai_interaction(p_id bigint, p_rating smallint)
returns void
language sql
security invoker
set search_path = public
as $$
  update ai_interactions
     set rating = p_rating
   where id = p_id and user_id = auth.uid();
$$;

grant execute on function public.ai_calls_in_window(text, interval) to authenticated;
grant execute on function public.record_ai_call(text, text, int, int) to authenticated;
grant execute on function public.ai_tokens_today() to authenticated;
grant execute on function public.rate_ai_interaction(bigint, smallint) to authenticated;
