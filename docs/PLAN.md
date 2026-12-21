# Quizle — Improvement plan

This plan comes from a review of the project on 2026-12-21. Each phase runs in **its own chat and its own branch**. Every phase ends with a kickoff message to paste into a new chat.

## Conventions (apply to every phase)

- **Branch:** create the phase's branch from the latest `main`.
- **Language:** everything committed to git is in English: code, comments, docs, commit messages, PR titles and descriptions. Talk to the owner in Greek.
- **Free only:** every solution must be **completely free and must not require a credit card**. Paid APIs, LLM-generated questions (e.g. Gemini) and services that ask for a card even on a free plan are ruled out.
- **End of phase:** open a PR to `main` and tell the owner which Claude model is recommended for the next phase. Then mark the phase as done in this file, in the same PR.
- **After the last phase:** refresh `README.md` so it describes the project as it is then (the "Final — README refresh" section).

**Out of scope (owner's decision):** checking answers on the server, hiding answers from the JSON files, preventing replays (players are trusted), an answer review screen at the end, and the quality or datedness of OpenTDB questions.

## Summary

| # | Phase | Branch | Model | Size | Status / priority |
|---|---|---|---|---|---|
| 1 | Fix repeated questions (urgent) | `fix/question-duplicates` | Opus 5.6 | M | ✅ Done (2026-12-22) |
| 2 | Quick fixes | `fix/quick-wins` | Sonnet 5.6 | M | High |
| 3 | Local question bank and safer workflow | `feat/question-bank` | Opus 5.6 | L | **High, soon**: after Phase 1 only 8 categories have unused questions left |
| 4 | Split `app.js` into modules, tests, lint | `refactor/app-modules` | Opus 5.6 | L | Medium |
| 5 | Leaderboard in SQL | `perf/leaderboard-sql` | Sonnet 5.6 | M | Medium |
| 6 | Secure sign-in (PIN checked on the server, RLS) | `security/server-side-auth` | Opus 5.6 (or Fable 5.2) | L | High, after 4 |
| 7 | Accessibility and assets | `feat/accessibility-polish` | Sonnet 5.6 | M | Low |
| 8 | Player stats (optional) | `feat/player-stats` | Sonnet 5.6 | M | Low |
| 9 | Second question source (optional) | `feat/second-question-source` | Opus 5.6 | M | Only if Phase 3 shows there aren't enough questions |
| Final | README refresh | `docs/readme-refresh` | Sonnet 5.6 | S | After the last phase |

**Why this order:** Phase 1 stops the damage before the next days go live. Phase 2 closes small but real bugs at low risk. Phase 3 fixes the repeats for good. Phase 4 comes before 5 and 6 because both also change `app.js` a lot: they are easier and safer on code that is split into modules and covered by tests.

**Models:** Opus 5.6 where design or careful data handling is needed. Sonnet 5.6 for well-defined implementation work. Fable 5.2 is the most capable model but costs more, and is probably worth it only for Phase 6. Haiku 5.5 is enough for any small fix that comes up in between.

**Network:** the cloud container cannot reach `opentdb.com` (the server resets the TLS connection, even though the environment's proxy allows the host). Phases that call OpenTDB (3, and 9 for its own source if the same happens) should run the generator through the GitHub Action with `workflow_dispatch` on the phase's branch: GitHub's runners reach OpenTDB normally.

**Supabase:** Phases 5 and 6 need SQL in the database. Claude has no access to the dashboard. It writes migrations under `supabase/migrations/` and the owner runs them in the SQL editor (or with the Supabase CLI).

---

## Phase 1 — Fix repeated questions ✅

**Branch:** `fix/question-duplicates` · **Model:** Opus 5.6 · **Done:** 2026-12-22

**What we knew:**
- Since August, 28–30% of each month's questions were repeats.
- 95% came from 4 categories that had used up OpenTDB's easy/medium multiple-choice questions:

  | Category | Repeats | Distinct questions |
  |---|---|---|
  | Art & Culture | 77% | 32 |
  | Mythology | 68% | 48 |
  | Famous People | 66% | 44 |
  | Animals | 64% | 50 |

- `scripts/generate-opentdb.js` knowingly used a duplicate after 30 failed retries. In the Action logs that happened 13–24 times a week.
- The duplicate check was only `trim().toLowerCase()`.

**What was done:**
- Question text is normalized for duplicate checks (case, punctuation, accents, spacing).
- One OpenTDB session token per run, never reset. A category with no unused questions is skipped for the run and another category is picked. A repeat is never used as a fallback.
- Questions are requested in batches of 10, and one at a time once a query has fewer than 10 left.
- Category choice: yesterday's categories are avoided, the rest are weighted by days since last use (no fixed rotation).
- `--repair-from YYYY-MM-DD|tomorrow` replaces repeats in upcoming days only. It ran through the Action and fixed 2026-12-23 to 2026-12-31 (31 questions replaced, 10 category swaps). 2026-12-22 was already live in Athens and was left as it was.
- `scripts/validate-questions.js` checks structure and repeats. The workflow runs it before committing.
- Workflow: repair from tomorrow on every run, concurrency group, inputs passed through env, `git pull --rebase` before push, the run fails (after committing) when the generator reports a problem.

**Finding for Phase 3:** besides the 4 categories above, Technology and Sports have also run out of easy/medium questions. The generator skips them automatically, but only 8 categories remain (General Knowledge, History, Science, Geography, Movies, Music, TV & Series, Video Games).

---

## Phase 2 — Quick fixes

**Branch:** `fix/quick-wins` · **Model:** Sonnet 5.6

**Tasks:**
1. **Options inserted as HTML without escaping:** in `js/app.js` (around line 1066) each option's text goes in through `innerHTML`, and so does `cat.name` in several places. Use `textContent` or `escapeHtml`. Real incident: on 2026-11-23 the options `<marquee></marquee>` etc. showed up as empty buttons.
2. **README:** remove the image URL that contains `?token=GHSAT…` and use a relative `assets/…` path. Update statements that are no longer true (e.g. the number of icon packs).
3. **supabase-js:** pin an exact version (not `@2`) with SRI. Initialize it lazily inside a try, not at the top of the file. If it fails to load, the game must still be playable and only the leaderboard / Save show a message.
4. **Questions fail to load:** wire up `loadingRetryBtn`, hide the spinner and show a clear message.
5. **`getTodayKey` / `getThisMonday`:** use `Intl.DateTimeFormat('en-CA', {timeZone}).formatToParts` instead of parsing the output of `toLocaleString`. `fetchActiveUsers` must compute its cutoff in Athens time.
6. **Stale streak:** when the last day played is before yesterday, show 0 (for both anonymous and signed-in players).
7. **`?edition100day=1`:** `trySaveScore` must not save a score while the edition preview is active, or must use `state.todayKey` with a proper check.
8. Remove `getDayIndex` / `ANCHOR_EPOCH_DAY`, which are unused.

**Done when:** verified with Playwright on a local server: the 2026-11-23 file (options with tags are visible), a missing day file (Retry works) and a blocked CDN (the quiz is playable).

**Kickoff message:**
```
Work on a new branch fix/quick-wins from the latest main. Read docs/PLAN.md (Conventions and Phase 2) and implement all the tasks. Verify every fix by running the site locally with Playwright, and send me screenshots of the 2026-11-23 file and of the load-failure screen.
```

---

## Phase 3 — Local question bank and safer workflow

**Branch:** `feat/question-bank` · **Model:** Opus 5.6

**Goal:** fix repeats for good. Generating questions should take seconds instead of minutes, and we should know how many questions are left in each category.

**Tasks:**
1. `scripts/build-bank.js`: downloads the whole of OpenTDB, per category with a session token and `amount=50`, all difficulties, multiple choice only. Results go to `bank/opentdb.json` with a stable id per question (hash of the normalized text). It runs in the GitHub Action (see Network above).
2. Map each Quizle category to several OpenTDB categories:

   | Quizle category | OpenTDB categories (id) |
   |---|---|
   | Art & Culture | Art (25), Books (10), Musicals & Theatres (13) |
   | Famous People | Celebrities (26), Politics (24) |
   | Technology | Computers (18), Gadgets (30), Mathematics (19) |
   | Animals | Animals (27) |
   | Mythology | Mythology (20) |
   | Sports | Sports (21) |

   Also consider adding new categories (Comics, Board Games, Vehicles, etc.) or retiring some. Use `hard` questions only where needed.
3. The generator reads from the bank instead of the API. It picks only unused questions, and only from categories with enough left. No retries, no 5.5-second waits.
4. Near-duplicate check (Jaccard on words, threshold around 0.8). The same correct answer must not come back within about 60 days.
5. `scripts/inventory.js`: how many unused questions are left per category and how many weeks they last at the current rate. Shown in the Action's job summary.
6. Workflow improvements:
   - the scheduled run only on `main`
   - weekly bank rebuild
   - fail (GitHub sends an email) when fewer than 7 days of questions are ready or a category drops below 4 weeks
7. Update the README. Remove `scripts/generate-gemini.legacy.js` and `scripts/generate-edition-100day.js` or move them to `scripts/legacy/`.

**Done when:** generating 28 days locally from the bank takes under a minute, with zero repeats according to the validator, and the inventory shows in the Action.

**Kickoff message:**
```
Work on a new branch feat/question-bank from the latest main. Read docs/PLAN.md (Conventions and Phase 3) and implement it. This container can't reach opentdb.com, so build the bank through the GitHub Action on this branch. Start by building the bank and show me the inventory per category BEFORE we decide the category mapping.
```

---

## Phase 4 — Split app.js into modules, tests, lint

**Branch:** `refactor/app-modules` · **Model:** Opus 5.6

**Tasks:**
1. Split `js/app.js` (1,478 lines) into native ES modules, without a bundler: `config`, `dates`, `state`, `storage`, `supabase`, `render/*`, `leaderboard`, `save-flow`, `editions`, `share`, `main`.
2. Remove duplicated code:
   - leaderboard row rendering exists twice
   - the weekly totals exist three times
   - the date helpers are duplicated between the frontend and the scripts
3. Define special editions (100-day, World Cup) in a config structure, e.g. `editions.js`, with dates and settings, instead of constants and `if`s in the code.
4. A single source for the app version: either a script that updates `version.json` and every `?v=` together, or hashed file names. Today `v7` is changed by hand in 4 places.
5. Clean-up: the `scratch/` folder, `icon-preview.html` (no longer public), unused assets (`favicon.png`?), old categories (`Food & Drinks`, `Nature & Animals`) in `icons.js` unless the old files need them.
6. `package.json` with ESLint, tests with `node:test` (dates, streak, `buildAnswersFromScore`, emoji share, questions-store) and a Playwright smoke test (plays a full quiz). A GitHub Action runs lint and tests on every push / PR.

**Done when:** behaviour is exactly the same (checked with Playwright before and after), and lint and tests are green in CI.

**Kickoff message:**
```
Work on a new branch refactor/app-modules from the latest main. Read docs/PLAN.md (Conventions and Phase 4) and implement it. Before changing anything, write a Playwright smoke test for today's behaviour (intro → quiz → results → share text) so you can prove nothing changed. No changes to how the game behaves.
```

---

## Phase 5 — Leaderboard in SQL

**Branch:** `perf/leaderboard-sql` · **Model:** Sonnet 5.6

**Problem:** the frontend downloads every row of `scores` and adds them up in the browser. PostgREST returns at most 1000 rows by default, so Past Leaderboards and the active-users list will silently be cut off and show wrong results.

**Tasks:**
1. `supabase/migrations/…_leaderboards.sql` with views or RPCs:
   - `daily_leaderboard(day)`
   - `weekly_leaderboard(monday)`
   - `past_week_winners()`
   - `active_users(days)`

   Ranking with `rank()` in SQL. Indexes on `scores(played_at)` and `scores(user_id, played_at)`, and a unique constraint on `(user_id, played_at)` if there isn't one.
2. The frontend calls these views / RPCs instead of today's queries.
3. README instructions on how to run the migrations.

**Done when:** the results match today's on real data (the owner compares them), and no frontend query downloads the whole table.

**Kickoff message:**
```
Work on a new branch perf/leaderboard-sql from the latest main. Read docs/PLAN.md (Conventions and Phase 5) and implement it. You have no access to Supabase: write the migrations and give me exact instructions on what to run in the SQL editor and how to check that the numbers match today's.
```

---

## Phase 6 — Secure sign-in

**Branch:** `security/server-side-auth` · **Model:** Opus 5.6 (Fable 5.2 if you want the most capable model for this part)

**Problem:**
- The browser reads `users.pin_hash` with the anon key (`app.js` around line 815). So every hash is public, and a 4-digit PIN hashed with unsalted SHA-256 is cracked instantly.
- Writing `quizle_user` in localStorage is enough to appear as another player.
- Without `auth.uid()`, RLS policies cannot restrict who writes scores and streaks.

The score can still be computed in the browser (players are trusted). The goal is only that nobody can take over or impersonate someone else's account.

**Tasks:**
1. First, a **design proposal** for approval, comparing at least two options:
   - (a) a Supabase Edge Function `login(username, pin)`: bcrypt, rate limiting, and its own JWT with `sub` = user id, so RLS works with `auth.uid()`
   - (b) Supabase Auth (e.g. anonymous sign-in, linking username and PIN through an RPC)

   Keep the username + PIN experience. Both options must fit the free plan.
2. Migrate existing users: the next successful login re-hashes the PIN with bcrypt. Nobody should need a reset.
3. RLS:
   - no `select` on `pin_hash` for the anon role
   - insert / update on `scores` and the streak only for your own user
   - usernames public only through a view
4. The frontend stores the session token instead of `{id, username}` and logs out when it expires.
5. Documentation: which settings and secrets go into Supabase, and the order of deployment with no downtime.

**Done when:** with the anon key and `curl` you can't read `pin_hash`, can't write a score for another user and can't change another user's streak. The normal login / save flow works.

**Kickoff message:**
```
Work on a new branch security/server-side-auth from the latest main (after Phases 4–5). Read docs/PLAN.md (Conventions and Phase 6). Start ONLY with a design proposal and wait for my approval before writing code. You have no access to Supabase: put all SQL and settings in migrations with step-by-step instructions for me.
```

---

## Phase 7 — Accessibility and assets

**Branch:** `feat/accessibility-polish` · **Model:** Sonnet 5.6

**Tasks:**
1. Right / wrong must be visible without colour too (✓/✗ icon).
2. `aria-live` for the question and the result, proper focus handling on every new question and screen.
3. Keyboard shortcuts 1–4 / A–D.
4. Contrast check in light and dark mode. `prefers-reduced-motion`.
5. Favicons and icons in proper sizes (32, 180, 192, 512 and maskable). Today the favicon is 124 KB and the World Cup favicon 316 KB. Update `manifest.json` too.

**Done when:** Lighthouse accessibility is ≥ 95, and the quiz can be played start to finish with the keyboard only.

**Kickoff message:**
```
Work on a new branch feat/accessibility-polish from the latest main. Read docs/PLAN.md (Conventions and Phase 7) and implement it. Measure Lighthouse before and after and show me the numbers.
```

---

## Phase 8 — Player stats (optional)

**Branch:** `feat/player-stats` · **Model:** Sonnet 5.6

A Wordle-style stats screen: games played, average score, score distribution 0–9, current and best streak, best and worst category. Data from localStorage, and for signed-in players from Supabase (after Phase 6).

**Kickoff message:**
```
Work on a new branch feat/player-stats from the latest main. Read docs/PLAN.md (Conventions and Phase 8). First propose the screen design (a mockup), then implement it.
```

---

## Phase 9 — Second question source (optional)

**Branch:** `feat/second-question-source` · **Model:** Opus 5.6

Only if the Phase 3 inventory shows that some categories run out in less than 6 months. A candidate source is The Trivia API. Before anything else, confirm that its free tier **does not ask for a card**, that it allows this use, and what its licence says. If any of these fails, the source is rejected. Questions from the new source go into the same bank, and duplicate checks run across all sources.

**Kickoff message:**
```
Work on a new branch feat/second-question-source from the latest main. Read docs/PLAN.md (Conventions and Phase 9). The solution must be completely free and must not need a card. Start by checking that, the licence and how many questions the source has per category, and bring me the findings before integrating it.
```

---

## Final — README refresh

**Branch:** `docs/readme-refresh` · **Model:** Sonnet 5.6

After the last phase that gets done, rewrite `README.md` so it matches the project as it is then: features, how questions are generated (bank, validator, workflow), how to run it locally, tests and lint, Supabase migrations and setup, special editions, and the free-only constraint. Remove anything outdated.

**Kickoff message:**
```
Work on a new branch docs/readme-refresh from the latest main. Read docs/PLAN.md (Conventions and the Final section) and rewrite README.md to match the current state of the project. Check every statement against the code.
```
