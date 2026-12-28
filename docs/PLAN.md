# Quizle — Improvement plan

Each phase runs in **its own chat and its own branch**. Read only Conventions, Summary, Done phases and your phase.

Kickoff message for a new chat:
```
Work on a new branch <branch> from the latest main. Read docs/PLAN.md (Conventions, Summary and Phase <n>) and implement it.
```

## Conventions

- **Language:** everything committed to git is in English. Talk to the owner in Greek.
- **Free only:** completely free, no credit card. No paid APIs, no LLM-generated questions, no services that ask for a card on a free plan.
- **End of phase:** mark it done here and shrink its section to a short note under Done phases (same PR), open a PR to `main`, and tell the owner the recommended model for the next phase.
- **Out of scope (owner's decision):** server-side answer checking, hiding answers, preventing replays (players are trusted), an answer review screen, quality or datedness of OpenTDB questions.
- **Network:** cloud containers can't reach `opentdb.com` (`the-trivia-api.com` is allowed in the Quizle environment). Run anything that calls a question source through the GitHub Action (`workflow_dispatch` on the phase's branch).
- **Caching:** never give a long cache to a file that changes under the same name (`vercel.json`). Phones that got `style.css` with a one-year cache in autumn 2026 kept showing it in December.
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
| 7 | Accessibility and assets | `feat/accessibility-polish` | Sonnet 5.6 | ✅ Done |
| 8 | Player stats | `feat/player-stats` | Sonnet 5.6 | ✅ Done |
| 9 | Second question source | `feat/second-question-source` | Opus 5.6 | ✅ Done |
| Final | README refresh | `docs/readme-refresh` | Sonnet 5.6 | ✅ Done |

---

## Done phases (short notes for later phases)

- **1–2:** repeated questions and quick fixes.
- **3 — question bank:** all of OpenTDB is in `bank/opentdb.json`, rebuilt weekly; `scripts/generate-questions.js` reads only the banks (no repeats, near duplicates or answers used within 60 days). Category mapping: `scripts/lib/categories.js`. When the Action fails for a category, retire or merge it there.
- **4 — modules, tests, lint:** native ES modules (`js/main.js`, layout in the README), ESLint, `node:test` unit tests, Playwright smoke tests (`tests/e2e/helpers.js` mocks Supabase), CI in `.github/workflows/ci.yml`.
- **5 — leaderboard in SQL:** `daily_leaderboard`, `weekly_leaderboard`, `past_week_winners`, `active_users` (`SECURITY INVOKER`, need anon read of `scores` and `users.id, users.username`). Migrations are tested in CI by `supabase/tests/run.sh`.
- **6 — protect PINs (light, owner's choice for 3 players):** `check_pin()` checks the PIN in the database with a 15-minute lock after 5 wrong tries; column grants hide `pin_hash` and stop anon updates of anything but streaks and any change to scores. No sessions or bcrypt: players stay trusted and nobody re-enters their PIN. Signed-in Supabase data for Phase 8: `users.streak, streak_last` and `scores` stay readable.
- **7 — accessibility and assets:** Lighthouse accessibility 94 → 100; `tests/e2e/accessibility.spec.js` runs axe-core on every screen (light and dark) and plays a keyboard-only game, so keep it green when changing the UI (new text colours: use `--clr-text-muted`, not `--clr-text-dim`). Icons: `assets/favicon-32.png`, `apple-touch-icon-180.png`, `icon-192/512.png`, `icon-maskable-192/512.png`.
- **8 — player stats:** `js/stats.js` (pure, unit-tested) and `js/stats-screen.js`; category names per day are cached in `quizle_day_categories` (saved at finish, older days read once from `questions/`). A new UI icon needs a symbol in all five icon packs (`assets/packs/`) plus `EMOJI_MAP`; `tests/unit/icons.test.mjs` checks it.
- **9 — second source:** The Trivia API (free, no key, CC BY-NC 4.0: **Quizle must stay non-commercial**) in `bank/the-trivia-api.json`, collected by `scripts/build-bank-tta.js` (random draws per category × difficulty; unchanged buckets are skipped) in the weekly Action; `TTA_RULES` in `categories.js` sorts it by category and tags; credits on the Statistics screen. A dry run on 2026-12-22 filled days to **mid-August 2028**; Famous People runs out first (~April 2027), then Technology and TV & Series (~September 2027). Unused: The Trivia API's Food & Drink (~580 questions), a possible new category.
- **Final — README and public release:** README rewritten in the first person and checked against the code, with screenshots (`docs/screenshots/`, light and dark). Added `LICENSE` (MIT) and `THIRD_PARTY_NOTICES.md` (question licences, Phosphor Icons' MIT notice for the SVG packs); removed `scripts/legacy/`; no secrets in the files or the history (the Supabase key in `js/config.js` is public by design). Keep the README in step when something changes.
- **After the plan (2026-12-28):**
  - **Sign in by name** for players the save list hides after 30 days without a score.
  - **Daily reminder:** `js/reminder.js`, `sw.js`, the `daily-reminder` Edge Function and `push_subscriptions`; setup and how to test on real phones in the README. Tried on an iPhone and an Android phone. The function runs with "Verify JWT" off on purpose: `claim_due_reminders()` decides who gets a reminder. Android can show it some minutes late when the phone is idle; `Urgency: high` in the function is the next thing to try if that bothers anyone.
  - **Publishable key** instead of the old anon key, which Supabase is retiring. The old keys can be disabled in the dashboard once this version is live.
  - **Leaderboards** load ahead and refresh in the background (`showRows()` in `js/leaderboard.js`).
  - **Buttons and links:** which style to use when is in `docs/DESIGN.md`.
