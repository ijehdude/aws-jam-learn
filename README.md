# CloudForge

A self-paced curriculum that teaches AWS architecture the way an architect works — by making
trade-off decisions under constraints and being told why you were right or wrong — finishing in a
Jam-style scored challenge mode.

> **CloudForge is an independent study tool. Not affiliated with, endorsed by, or sponsored by
> Amazon Web Services, Inc. AWS and AWS Jam are trademarks of Amazon.com, Inc. or its affiliates.**
>
> Do not add AWS or Fast Lane branding, do not copy course materials, and keep the challenge mode
> named **Forge Mode** in all UI copy.

---

## Status — all four phases complete

**16 of 16 modules authored.** 80 lessons, 243 assessment items, 27 diagrams, 14 labs,
13 checkpoints, 167 concepts, 26 service reference pages, and 12 Forge challenges — three in each
of the four exam domains.

| Area | State |
|------|-------|
| Design tokens, light + dark, WCAG 2.1 AA verified in both | ✅ |
| Content pipeline: MDX loader, Zod schemas, build-blocking lint (10 rules) | ✅ |
| All seven item types — `mcq` `multi` `scenario` `tradeoff` `ordering` `hotspot` `fill` | ✅ |
| `/api/attempts` — server-side grading for every type | ✅ |
| Three canvases: **VPC Designer**, **Tier Builder**, **Event Pipeline** | ✅ |
| Placement diagnostic — adaptive-lite, server-authoritative, 20 items | ✅ |
| Full dashboard: readiness ring, domain bars, module grid, weakest concepts, 12-week heatmap | ✅ |
| ⌘K command palette over modules, lessons, concepts and services | ✅ |
| AI layer — explain, variant, coach, debrief — behind a rate limit, a budget and a per-user opt-out | ✅ |
| `/reference/[service]` — 26 statically generated pages with JSON-LD | ✅ |
| **Module 14 capstone** — a three-stage build across all three canvases, no lessons | ✅ |
| **Forge Mode** — 12 challenges, timer, hint ladder, scoring, side-by-side debrief diff | ✅ |
| Anonymous leaderboard behind `FEATURE_LEADERBOARD` | ✅ |
| Data export (JSON) and hard delete with cascade | ✅ |
| Mastery + SRS + grading + placement + Forge pure cores, 100% line/branch/function coverage | ✅ |
| Supabase schema, RLS on every table, transactional `record_attempt` and `finish_forge_run` | ✅ |
| Responsive down to 320px, verified by test on every route | ✅ |

The app runs **without Supabase and without an Anthropic key**. Lessons, diagrams, drills, labs,
Forge challenges and every grade work signed out; only persistence needs an account, and the AI
layer is optional everywhere it appears.

---

## Forge Mode

A challenge is a situation, a clock, and three to five decisions with no obviously right answer.
Content lives in `content/forge/challenges/*.yaml` and is validated by lint rule 10, which enforces
three challenges per domain, one correct option per task, a `constraint_flip` on every incorrect
one, and a reference decision for every task.

**Scoring** (`lib/forge`, a pure core):

| Rung | Multiplier | Note |
|------|-----------|------|
| No hint | ×1 | |
| Hint 1 | ×0.9 | |
| Hint 2 | ×0.75 | Penalties replace rather than stack — see the PRD-AMBIGUITY note in `lib/forge/index.ts` |
| Reveal the answer | ×0 | Scores nothing and still explains; a blank screen teaches nothing |

A run finishing inside the clock earns a bonus of up to 15% of the points actually earned, scaled by
the fraction of time left. The reported percentage is capped at 100 so the medal ladder — gold 90,
silver 75, bronze 60 — stays legible.

**What the browser never receives.** `toPublicChallenge()` strips `correct`, `why`,
`constraint_flip`, every hint and the reference architecture, then shuffles each task's options with
a per-task seed. Hints are fetched one rung at a time from `/api/forge/[id]/hint`, so unbought text
is not in the page to be read. Grading happens in `/api/forge/[id]/submit` and the run is finalised
by `finish_forge_run`, which is idempotent — a double submit returns the first score rather than
overwriting it.

---

## Account controls

`/settings` offers three things, all of them server-enforced:

- **AI opt-out** — stored in `profiles.settings.ai_opt_out` and checked by `guardAiRequest` before
  the budget and the rate limit. A learner who opts out is in the same state as a deployment with no
  API key, which is a fully working app.
- **Export** — `GET /api/account/export` returns every row held against the account as one JSON
  document, assembled by a `security invoker` function so it cannot return anyone else's data.
- **Delete** — `POST /api/account/delete` requires the phrase *delete my account* and calls
  `delete_my_account()`, which removes the `auth.users` row; every learner table cascades from it.
  `security definer` rather than the service role, because §12 reserves the service-role key for the
  seed script — the function takes no argument a caller could point at somebody else.

---

## Local setup

```bash
pnpm install
cp .env.example .env.local     # every value is optional for a first run
pnpm dev                       # http://localhost:3000
```

Useful commands:

```bash
pnpm lint:content   # the build-blocking content lint (§8)
pnpm test           # unit tests for the pure cores
pnpm test:cov       # …with the 100% coverage gate
pnpm test:e2e       # Playwright: journeys, curriculum, a11y, mobile, canvases
pnpm typecheck
pnpm build          # lint:content → next build → check:bundle
```

`pnpm build` runs three gates in order. It fails if any content item is missing a
`constraint_flip`, if the type check fails, or if an answer key or server-only env var name is
found in a client chunk.

---

## Supabase bootstrap

1. Create a project at [supabase.com](https://supabase.com).
2. Put the URL and anon key in `.env.local`; keep the service-role key server-side only.
3. Apply the migrations — **never edit the schema in the dashboard**:

   ```bash
   supabase link --project-ref <ref>
   supabase db push          # applies supabase/migrations/*.sql in order
   ```

4. Seed the content mirrors (needs `SUPABASE_SERVICE_ROLE_KEY`):

   ```bash
   pnpm seed:content
   ```

5. In **Authentication → URL Configuration**, add `<site-url>/auth/callback` as a redirect URL.
   For GitHub sign-in, add the OAuth provider and use the same callback.

The mirrors in `modules` / `items` / `forge_challenges` carry **no answer keys** — only ids, tags,
point totals and a content hash. Stems, options, `why` text, `constraint_flip` and hints live in
`/content` and are read server-side only.

---

## Authoring a new module

Content is files in the repo. There is no CMS.

```
content/
  curriculum.yaml                 ← add or flip a row here first
  reference/concepts.yaml         ← every concept tag must resolve to an id in here
  reference/services.yaml
  modules/NN-<slug>/
    module.yaml                   ← frame, objectives, domains, concepts, prerequisites
    lessons/01-<lesson-slug>.mdx  ← 2-digit prefix; frontmatter slug must match the filename
    lab.yaml
    checkpoint.yaml               ← lists item ids
  items/<slug>.yaml               ← the assessment bank for the module
  diagrams/<id>.tsx               ← plus a registry entry in diagrams/index.ts
```

**Steps**

1. In `content/curriculum.yaml`, set the module's `status` to `authored`. Until you do, the lint
   treats it as planned inventory and does not hold it to the completeness rules — which is what
   lets a phase ship without 14 finished modules.
2. Write `module.yaml`. The `frame` is a *situation*, not a definition.
3. Write ≥6 lessons. Each ends with **the decision it enables**, not a summary.
4. Write ≥12 items in `content/items/<slug>.yaml`.
5. Write `lab.yaml` and `checkpoint.yaml` (≥10 items).
6. Run `pnpm lint:content` until it is clean.

### Item types

| Type | Response shape | Notes |
|------|----------------|-------|
| `mcq` | `{ choice }` | Exactly 4 options, exactly 1 correct |
| `multi` | `{ choices }` | ≥2 correct; the stem must state how many to pick |
| `scenario` | `{ choice }` | Single choice with a long-form situation |
| `tradeoff` | `{ choice }` | Must declare the `priority` that decides it |
| `ordering` | `{ order }` | Authored order **is** the answer key; ≥3 steps, each with a `why` |
| `hotspot` | `{ choice }` | Names a `diagram` plus `regions` positioned as percentages |
| `fill` | `{ text }` | `answer.accept` list, plus `nearMisses` the author anticipates |

Options are **shuffled at serve time**, deterministically per item id, so never
refer to an option by letter or position in prose — the lint rejects it.
`ordering` steps are shuffled the same way.

### The one rule that matters

Every **incorrect** option must carry a `constraint_flip`: *under what different constraint would
this wrong answer have been the right one?*

```yaml
- id: a
  text: "Add a deny rule to the security group"
  correct: false
  why: >
    Security groups have no deny rules — they are allow-only.
  constraint_flip: >          # REQUIRED — the build fails without it
    If the goal were to *permit* a specific source rather than block one, the
    security group would be the right layer — it is stateful and follows the
    instance wherever it moves.
```

That single field is what separates architecture training from a question bank. The content lint
fails the build when one is missing, and there is no override.

`ordering` and `fill` items have no distractor options to hang a flip off, so they carry an
**item-level** `constraint_flip` instead — under what different constraint would a different
answer have been right? The lint requires it there too.

Forge challenge tasks follow the same rule, enforced by lint rule 10, which additionally rejects a
correct option that carries a flip — if it would have been right under a different constraint too,
it is not the answer.

### Authoring a Forge challenge

One file per challenge in `content/forge/challenges/`. Required: a `brief` in the second person, 3–5
tasks, a `reference.decisions` entry per task **in task order** (the debrief pairs them positionally
and the lint checks the lengths match), and at least three challenges in each of the four domains.
Hints are optional and capped at two; the reveal rung is added automatically, so a task with one
hint offers hint 1 and then the reveal.

Prose in a task — the prompt, the hints, the debrief — may not name an option by letter. Options are
shuffled per learner with a per-task seed, so any such reference is wrong on screen, and the lint
catches it.

### Available MDX components

`<Diagram id="…" highlight="step-2" />` · `<Compare columns rows chooseWhen />` ·
`<Callout type="gotcha|exam|cost|security">` · `<Decision question options answer reveal />` ·
`<Snippet lang filename code />`

`Compare` requires `chooseWhen` at the type level — a comparison that does not end in a decision
is a summary.

---

## Architecture

```
Next.js 15 (App Router, RSC) + TypeScript strict
Tailwind CSS v4 (CSS-first tokens) + Radix primitives
Supabase (Postgres, Auth, RLS) via @supabase/ssr
MDX via next-mdx-remote/rsc with a custom component registry
Zod on every content schema and every API boundary
Vitest (unit) + Playwright (e2e, a11y, mobile)
```

Five decisions hold the rest together:

- **AD1 — grading is server-side, always.** The client posts a response to `/api/attempts`; the
  server loads the key from `/content`, grades with a pure function, and returns the feedback.
  Answer keys never enter a bundle, and mastery cannot be tampered with from the browser.
- **AD2 — content is static, progress is dynamic.** Lessons and items (minus keys) are statically
  generated; progress-dependent UI hydrates from Supabase.
- **AD3 — pure cores.** `lib/grading`, `lib/mastery`, `lib/srs` and `lib/forge` have zero I/O, no
  clock reads and a 100% coverage requirement. `lib/canvas` and `lib/placement` follow the same rule.
- **AD4 — one transaction per attempt.** `record_attempt()` writes the attempt, the mastery rows
  and the review-queue row together, under the caller's own RLS context. `finish_forge_run()` does
  the same for a Forge run — score, decisions and mastery in one idempotent call.
- **AD5 — optimistic UI, authoritative server.** If the server disagrees with a local guess, the
  server wins silently.

### Canvases

All three are built. Each is a pure `validate(state, target) → { passed, violations[] }` function in
`lib/canvas`, with a React editor beside a live diagram:

- **VPC Designer** (`lib/canvas/vpc-designer.ts`) — CIDR overlap, AZ coverage per tier,
  public/private routing, NAT placement and zone-locality.
- **Tier Builder** (`lib/canvas/tier-builder.ts`) — zone redundancy, Multi-AZ standby placement,
  public/private placement, and whether security groups chain by reference rather than by CIDR.
- **Event Pipeline** (`lib/canvas/event-pipeline.ts`) — producer/consumer structure, cycles, buffer
  placement, delivery semantics and whether every asynchronous consumer has a dead-letter queue.

The capstone lab in module 14 is the only place all three appear in sequence, and a choice made in
one stage constrains what is available in the next.

Violations are human-worded advice, never rule names: *"The NAT gateway sits in a private subnet,
which has no route to the internet gateway. It will report Available and quietly drop everything
you send it."*

### Known deviation from the PRD

`§F6` prints the mastery update as `mastery_old + α * (outcome * difficultyWeight - mastery_old/100)`.
Taken literally the two terms are on different scales, so an incorrect answer moves the score by
about −0.09 points and mastery only ever ratchets upward. `lib/mastery/index.ts` implements the
dimensionally consistent form (`- mastery_old`) and flags the change in a comment. See
`nextMastery()` and the tests in `tests/unit/mastery.test.ts`.

---

## Accessibility and mobile

Both are gates, not aspirations, and both are enforced by `pnpm test:e2e`:

- Zero serious/critical axe violations on every route, in **light and dark**, desktop and phone.
- No route scrolls the page horizontally at 390px or 320px. Wide content — diagrams, comparison
  tables, code — scrolls inside its own focusable container.
- Full keyboard operation: `j`/`k` between sections, `n` for the next lesson, and the VPC Designer
  is a structured editor rather than drag-only so it is keyboard-native.
- Correct/incorrect always carries an icon and a text label, never colour alone.

---

## Deployment

- **Vercel.** `main` is production; PRs get previews.
- `pnpm build` runs the content lint and the bundle check, so a bad merge cannot reach production.
- Add `SUPABASE_SERVICE_ROLE_KEY` to the build environment so `seed:content` can run.
- `vercel.json` schedules the nightly job that applies mastery decay, prunes `ai_cache`, and clears
  Forge runs that were started and never submitted.
- Migrations apply in order: `0001_init` → `0002_record_attempt` → `0003_ai_rate_limits` →
  `0004_forge_and_account`.
- `FEATURE_LEADERBOARD=true` turns on the anonymous Forge leaderboard. It is server-read only —
  there is no `NEXT_PUBLIC_` flag, so it cannot be flipped from a browser.
