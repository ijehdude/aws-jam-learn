-- CloudForge initial schema (PRD §9).
-- Row-level security on every table. Users read/write only their own rows.
-- Content tables are read-only to clients and hold no answer keys.

-- ─────────── identity ───────────
create table profiles (
  id            uuid primary key references auth.users on delete cascade,
  display_name  text,
  avatar_url    text,
  onboarded_at  timestamptz,
  settings      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

-- ─────────── content mirrors (synced from /content at build) ───────────
-- Content lives in files; these tables exist so attempts can FK to items
-- and so queries can aggregate. Populated by scripts/seed-content.ts.
create table modules (
  slug              text primary key,
  number            int not null,
  title             text not null,
  estimated_minutes int,
  domains           text[] not null default '{}'
);

create table items (
  id           text primary key,
  module_slug  text not null references modules(slug),
  domain       text not null check (domain in ('secure','resilient','performant','cost')),
  type         text not null,
  difficulty   text not null check (difficulty in ('easy','medium','hard')),
  concepts     text[] not null default '{}',
  content_hash text not null          -- invalidates caches when item text changes
);

create table forge_challenges (
  id           text primary key,
  title        text not null,
  domain       text not null,
  difficulty   text not null,
  time_limit_s int not null default 1500,
  max_points   int not null
);

-- ─────────── progress ───────────
create table lesson_progress (
  user_id     uuid not null references profiles(id) on delete cascade,
  module_slug text not null references modules(slug),
  lesson_slug text not null,
  status      text not null check (status in ('unread','in_progress','complete')),
  scroll_pct  int not null default 0,
  updated_at  timestamptz not null default now(),
  primary key (user_id, module_slug, lesson_slug)
);

create table attempts (
  id           bigserial primary key,
  user_id      uuid not null references profiles(id) on delete cascade,
  item_id      text not null references items(id),
  session_id   uuid,                       -- groups a drill/checkpoint/review session
  context      text not null check (context in
                 ('placement','drill','checkpoint','review','inline','forge')),
  response     jsonb not null,             -- shape depends on item type
  correct      boolean not null,
  used_hint    boolean not null default false,
  time_ms      int,
  ai_generated boolean not null default false,
  created_at   timestamptz not null default now()
);
create index attempts_user_created_idx on attempts (user_id, created_at desc);
create index attempts_user_item_idx    on attempts (user_id, item_id);

create table mastery (
  user_id    uuid not null references profiles(id) on delete cascade,
  scope      text not null check (scope in ('module','domain','concept')),
  key        text not null,                -- module slug | domain id | concept tag
  score      numeric(5,2) not null default 50,
  attempts   int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, scope, key)
);

create table review_queue (
  user_id    uuid not null references profiles(id) on delete cascade,
  item_id    text not null references items(id),
  due_at     timestamptz not null,
  interval_d int not null default 1,
  lapses     int not null default 0,
  primary key (user_id, item_id)
);
create index review_queue_user_due_idx on review_queue (user_id, due_at);

create table lab_progress (
  user_id      uuid not null references profiles(id) on delete cascade,
  module_slug  text not null references modules(slug),
  step_index   int not null default 0,
  canvas_state jsonb,
  completed_at timestamptz,
  primary key (user_id, module_slug)
);

create table forge_runs (
  id           bigserial primary key,
  user_id      uuid not null references profiles(id) on delete cascade,
  challenge_id text not null references forge_challenges(id),
  mode         text not null check (mode in ('practice','ranked')),
  score        int not null default 0,
  max_score    int not null,
  hints_used   int not null default 0,
  duration_s   int,
  decisions    jsonb not null default '[]'::jsonb,  -- for the debrief diff
  completed_at timestamptz,
  created_at   timestamptz not null default now()
);

create table ai_interactions (
  id         bigserial primary key,
  user_id    uuid not null references profiles(id) on delete cascade,
  route      text not null,
  input_hash text not null,
  tokens_in  int,
  tokens_out int,
  rating     smallint,           -- -1 | null | 1
  created_at timestamptz not null default now()
);
create index ai_interactions_user_created_idx on ai_interactions (user_id, created_at desc);

create table ai_cache (
  cache_key  text primary key,   -- hash(route + item_id + inputs + content_hash)
  payload    jsonb not null,
  created_at timestamptz not null default now()
);

-- ─────────── row-level security ───────────

alter table profiles enable row level security;
create policy "own profile" on profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

do $$
declare t text;
begin
  foreach t in array array[
    'lesson_progress','attempts','mastery','review_queue',
    'lab_progress','forge_runs','ai_interactions'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "own rows" on %I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      t);
  end loop;
end $$;

-- Content tables: readable by anyone, writable only by the service role,
-- which bypasses RLS. No insert/update/delete policy exists on purpose.
do $$
declare t text;
begin
  foreach t in array array['modules','items','forge_challenges'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "public read" on %I for select using (true)', t);
  end loop;
end $$;

-- ai_cache is server-only: RLS on, no policies, so the anon key sees nothing.
alter table ai_cache enable row level security;

-- ─────────── profile bootstrap ───────────

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
