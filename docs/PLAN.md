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
| 3 | Local question bank | `feat/question-bank` | Opus 5.6 | **High, soon** |
| 4 | Split `app.js`, tests, lint | `refactor/app-modules` | Opus 5.6 | Medium |
| 5 | Leaderboard in SQL | `perf/leaderboard-sql` | Sonnet 5.6 | Medium |
| 6 | Secure sign-in | `security/server-side-auth` | Opus 5.6 (or Fable 5.2) | High, after 4–5 |
| 7 | Accessibility and assets | `feat/accessibility-polish` | Sonnet 5.6 | Low |
| 8 | Player stats (optional) | `feat/player-stats` | Sonnet 5.6 | Low |
| 9 | Second question source (optional) | `feat/second-question-source` | Opus 5.6 | Only if Phase 3 shows a shortage |
| Final | README refresh | `docs/readme-refresh` | Sonnet 5.6 | After the last phase |

Phase 4 comes before 5 and 6 because both change `app.js` a lot.

---

## Phase 3 — Local question bank and safer workflow

**Why:** Art & Culture, Mythology, Famous People, Animals, Technology and Sports have run out of easy/medium questions. The generator skips them, leaving 8 categories.

**Start** by building the bank and showing the owner the inventory per category **before** deciding the category mapping.

1. `scripts/build-bank.js`: download all of OpenTDB (per category, session token, `amount=50`, all difficulties, multiple choice) to `bank/opentdb.json`, with a stable id per question (hash of normalized text). Runs in the Action.
2. Map Quizle categories to OpenTDB ids: Art & Culture = 25, 10, 13 · Famous People = 26, 24 · Technology = 18, 30, 19 · Animals = 27 · Mythology = 20 · Sports = 21. Consider adding (Comics, Board Games, Vehicles…) or retiring categories. Use `hard` only where needed.
3. The generator reads from the bank: unused questions only, from categories with enough left.
4. Near-duplicate check (word Jaccard ≈ 0.8). Same correct answer not again within ~60 days.
5. `scripts/inventory.js`: unused questions and weeks left per category, shown in the job summary.
6. Workflow: schedule only on `main`, weekly bank rebuild, fail when < 7 days are ready or a category drops below 4 weeks.
7. Update README. Remove or move `generate-gemini.legacy.js` and `generate-edition-100day.js` to `scripts/legacy/`.

**Done when:** 28 days generate locally in under a minute, zero repeats per the validator, inventory shows in the Action.

## Phase 4 — Modules, tests, lint

**First** write a Playwright smoke test of today's behaviour (intro → quiz → results → share text). No behaviour changes.

1. Split `js/app.js` into native ES modules, no bundler: `config`, `dates`, `state`, `storage`, `supabase`, `render/*`, `leaderboard`, `save-flow`, `editions`, `share`, `main`.
2. Remove duplication: leaderboard row rendering (×2), weekly totals (×3), date helpers shared with scripts.
3. Special editions (100-day, World Cup) as config, e.g. `editions.js`.
4. Single source for the app version (today `?v=` and `version.json` are edited by hand).
5. Clean-up: `scratch/`, `icon-preview.html`, unused assets, old categories in `icons.js` unless old files need them.
6. `package.json` with ESLint, `node:test` tests (dates, streak, `buildAnswersFromScore`, emoji share, questions-store), Playwright smoke test, and a GitHub Action running them on push/PR.

**Done when:** behaviour is unchanged (Playwright before/after) and CI is green.

## Phase 5 — Leaderboard in SQL

**Why:** the frontend downloads all `scores` and sums them; PostgREST caps at 1000 rows, so results will be silently wrong.

1. Migration with views/RPCs `daily_leaderboard(day)`, `weekly_leaderboard(monday)`, `past_week_winners()`, `active_users(days)`, ranked with `rank()`. Indexes on `scores(played_at)` and `scores(user_id, played_at)`, unique `(user_id, played_at)` if missing.
2. Frontend uses them.
3. README: how to run migrations. Give the owner exact SQL editor steps and how to compare numbers.

**Done when:** results match today's on real data and no query downloads the whole table.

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

## Phase 9 — Second question source (optional)

Candidate: The Trivia API. **First** confirm the free tier needs no card, allows this use, its licence, and question counts per category; report before integrating. Same bank, duplicate checks across sources.

## Final — README refresh

Rewrite `README.md` to match the project (features, generation, running locally, tests/lint, Supabase setup, editions, free-only constraint), checking every statement against the code.
