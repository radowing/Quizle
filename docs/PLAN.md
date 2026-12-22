# Quizle — Improvement plan

Each phase runs in **its own chat and its own branch**. Read only Conventions, Summary, Done phases and your phase.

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
| 6 | Protect PINs (light) | `security/server-side-auth` | Opus 5.6 | ✅ Done (owner runs the migration) |
| 7 | Accessibility and assets | `feat/accessibility-polish` | Sonnet 5.6 | Low |
| 8 | Player stats (optional) | `feat/player-stats` | Sonnet 5.6 | Low |
| 9 | Second question source | `feat/second-question-source` | Opus 5.6 | **Needed by ~May 2027** (see Phase 3 result) |
| Final | README refresh | `docs/readme-refresh` | Sonnet 5.6 | After the last phase |

---

## Done phases (short notes for later phases)

- **1–2:** repeated questions and quick fixes.
- **3 — question bank:** all of OpenTDB is in `bank/opentdb.json`, rebuilt weekly; `scripts/generate-questions.js` reads only the bank (no repeats, near duplicates or answers used within 60 days). Category mapping: `scripts/lib/categories.js`. **The bank lasts only until about May 2027**; small categories run low from about February 2027: when the Action fails for a category, retire or merge it there.
- **4 — modules, tests, lint:** native ES modules (`js/main.js`, layout in the README), ESLint, `node:test` unit tests, Playwright smoke tests (`tests/e2e/helpers.js` mocks Supabase), CI in `.github/workflows/ci.yml`.
- **5 — leaderboard in SQL:** `daily_leaderboard`, `weekly_leaderboard`, `past_week_winners`, `active_users` (`SECURITY INVOKER`, need anon read of `scores` and `users.id, users.username`). Migrations are tested in CI by `supabase/tests/run.sh`.
- **6 — protect PINs (light, owner's choice for 3 players):** `check_pin()` checks the PIN in the database with a 15-minute lock after 5 wrong tries; column grants hide `pin_hash` and stop anon updates of anything but streaks and any change to scores. No sessions or bcrypt: players stay trusted and nobody re-enters their PIN. Signed-in Supabase data for Phase 8: `users.streak, streak_last` and `scores` stay readable.

## Phase 7 — Accessibility and assets

1. Right/wrong visible without colour (✓/✗).
2. `aria-live` for question and result; focus handling per question and screen.
3. Keys 1–4 / A–D.
4. Contrast in light and dark; `prefers-reduced-motion`.
5. Icons at 32, 180, 192, 512 and maskable (favicons are 124 KB and 316 KB today); update `manifest.json`.

**Done when:** Lighthouse accessibility ≥ 95 (report before and after) and the quiz is playable by keyboard only.

## Phase 8 — Player stats (optional)

Wordle-style stats screen: games, average, score distribution 0–9, current/best streak, best/worst category. From localStorage, plus Supabase for signed-in players. Propose a mockup first.

## Phase 9 — Second question source

**Why:** Phase 3 showed the OpenTDB bank lasts only until about May 2027.

Candidate: The Trivia API. **First** confirm the free tier needs no card, allows this use, its licence, and question counts per category; report before integrating. Add it as another file under `bank/` read by the same generator, so the repeat, near-duplicate and answer checks work across sources.

## Final — README refresh

Rewrite `README.md` to match the project (features, generation, running locally, tests/lint, Supabase setup, editions, free-only constraint), checking every statement against the code.
