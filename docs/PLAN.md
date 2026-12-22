# Quizle — Improvement plan

Each phase runs in **its own chat and its own branch**. Read only Conventions, Summary and your phase.

Kickoff message for a new chat:
```
Work on a new branch <branch> from the latest main. Read docs/PLAN.md (Conventions, Summary and Phase <n>) and implement it.
```

## Conventions

- **Language:** everything committed to git is in English. Talk to the owner in Greek.
- **Free only:** completely free, no credit card. No paid APIs, no LLM-generated questions, no services that ask for a card on a free plan.
- **End of phase:** mark it done here (same PR), open a PR to `main`, and tell the owner the recommended model for the next phase.
- **Out of scope (owner's decision):** server-side answer checking, hiding answers, preventing replays (players are trusted), an answer review screen, quality or datedness of OpenTDB questions.
- **Network:** cloud containers can't reach `opentdb.com`. Run anything that calls it through the GitHub Action (`workflow_dispatch` on the phase's branch).
- **Supabase:** Claude has no dashboard access. Write migrations under `supabase/migrations/`; the owner runs them.

## Summary

| # | Phase | Branch | Model | Priority |
|---|---|---|---|---|
| 1 | Fix repeated questions | `fix/question-duplicates` | Opus 5.6 | ✅ Done |
| 2 | Quick fixes | `fix/quick-wins` | Sonnet 5.6 | ✅ Done |
| 3 | Local question bank | `feat/question-bank` | Opus 5.6 | ✅ Done |
| 4 | Split `app.js`, tests, lint | `refactor/app-modules` | Opus 5.6 | ✅ Done |
| 5 | Leaderboard in SQL | `perf/leaderboard-sql` | Sonnet 5.6 | ✅ Done (owner runs the migration) |
| 6 | Secure sign-in | `security/server-side-auth` | Opus 5.6 (or Fable 5.2) | High, after 4–5 |
| 7 | Accessibility and assets | `feat/accessibility-polish` | Sonnet 5.6 | Low |
| 8 | Player stats (optional) | `feat/player-stats` | Sonnet 5.6 | Low |
| 9 | Second question source | `feat/second-question-source` | Opus 5.6 | **Needed by ~May 2027** (see Phase 3 result) |
| Final | README refresh | `docs/readme-refresh` | Sonnet 5.6 | After the last phase |

Phase 4 comes before 5 and 6 because both change `app.js` a lot.

---

## Phase 3 — Local question bank and safer workflow ✅

Done. `scripts/build-bank.js` keeps all of OpenTDB in `bank/opentdb.json` (4,501 questions on 2026-12-22, rebuilt weekly by the Action); `scripts/generate-questions.js` reads only the bank and skips repeats, near duplicates (word Jaccard ≥ 0.8) and answers used within 60 days; `scripts/inventory.js` writes unused questions and weeks left per category to the job summary; the workflow fails when fewer than 7 days are ready or a category drops below 4 weeks. Category mapping is in `scripts/lib/categories.js` (12 active categories; Mythology and Animals retired and merged into Art & Culture and Science).

**Result:** about 1,900 usable questions were left. A dry run built 151 more days (to the end of May 2027) before too few categories were left, and small categories (Famous People, Technology, Geography, Movies) drop below 4 weeks first, from about February 2027. When the Action fails for a category, retire or merge it in `categories.js`. Phase 9 (second source) is needed before the bank runs out.

## Phase 4 — Modules, tests, lint ✅

Done. `js/app.js` is split into native ES modules (entry point `js/main.js`; layout in the README). Leaderboard rows and weekly totals have one implementation each, special editions are data in `js/editions.js`, and `js/dates.js` is shared with the scripts (Node 22.12+ requires it as an ES module). `version.json` is the only app version. `scratch/`, `icon-preview.html`, unused assets and the retired category icons are gone. `package.json` adds ESLint, `node:test` unit tests and Playwright smoke tests; `.github/workflows/ci.yml` runs them on every push and pull request. The smoke tests pass on the old and the new code.

**Notes for later phases:** Supabase queries are in `js/leaderboard.js` (Phase 5) and `js/save-flow.js`, `js/progress.js`, `js/supabase.js` (Phase 6). The smoke tests block all network except the local server, so add Supabase mocks if a phase needs to test signed-in flows.

## Phase 5 — Leaderboard in SQL ✅

Done. `supabase/migrations/20261222000000_leaderboard_functions.sql` adds `daily_leaderboard(day)`, `weekly_leaderboard(monday)`, `past_week_winners(current_monday)` and `active_users(days, today)` (ranked with `rank()`, `SECURITY INVOKER`), an index on `scores(played_at)`, and a unique `(user_id, played_at)` when the data allows it (otherwise a plain index and a warning). The app calls only these functions for leaderboards and the player list. `supabase/checks/leaderboard_checks.sql` compares them with an independent calculation on real data; `supabase/tests/run.sh` tests the migration in CI on a stand-in schema with both uuid/date and bigint/text columns. README → Supabase has the SQL editor steps.

**Notes for Phase 6:** the functions run with the caller's rights, so they need anon `select` on `scores` and on `users.id, users.username`. When Phase 6 removes anon access to `users`, either keep a public view or column grant for `id, username`, or make these functions `SECURITY DEFINER` with a fixed `search_path`. The Playwright helper `tests/e2e/helpers.js` can already mock Supabase (real supabase-js, mocked REST), for testing sign-in.

## Phase 6 — Secure sign-in

**Why:** the anon key can read `users.pin_hash` (unsalted SHA-256 of 4 digits); editing `quizle_user` in localStorage impersonates anyone; RLS has no `auth.uid()`. Goal: nobody can take over or impersonate an account (scores may still be computed client-side).

**Start ONLY with a design proposal and wait for approval.**

1. Compare at least: (a) Edge Function `login(username, pin)` with bcrypt, rate limiting and own JWT (`sub` = user id); (b) Supabase Auth, e.g. anonymous sign-in linked to username + PIN by RPC. Keep username + PIN, free plan.
2. Existing users are re-hashed with bcrypt on next login; no resets.
3. RLS: no anon `select` on `pin_hash`; write only your own scores and streak; usernames public via a view.
4. Frontend stores the session token and logs out on expiry.
5. Document settings, secrets and a no-downtime deployment order.

**Done when:** with anon key + `curl` you can't read `pin_hash` or write another user's score/streak, and login/save works.

## Phase 7 — Accessibility and assets

1. Right/wrong visible without colour (✓/✗).
2. `aria-live` for question and result; focus handling per question and screen.
3. Keys 1–4 / A–D.
4. Contrast in light and dark; `prefers-reduced-motion`.
5. Icons at 32, 180, 192, 512 and maskable (favicons are 124 KB and 316 KB today); update `manifest.json`.

**Done when:** Lighthouse accessibility ≥ 95 (report before and after) and the quiz is playable by keyboard only.

## Phase 8 — Player stats (optional)

Wordle-style stats screen: games, average, score distribution 0–9, current/best streak, best/worst category. From localStorage, plus Supabase for signed-in players (after Phase 6). Propose a mockup first.

## Phase 9 — Second question source

**Why:** Phase 3 showed the OpenTDB bank lasts only until about May 2027.

Candidate: The Trivia API. **First** confirm the free tier needs no card, allows this use, its licence, and question counts per category; report before integrating. Add it as another file under `bank/` read by the same generator, so the repeat, near-duplicate and answer checks work across sources.

## Final — README refresh

Rewrite `README.md` to match the project (features, generation, running locally, tests/lint, Supabase setup, editions, free-only constraint), checking every statement against the code.
