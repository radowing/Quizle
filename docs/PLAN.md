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
- **Out of scope (owner's decision):** server-side answer checking, hiding answers, preventing replays (players are trusted), an answer review screen, quality or datedness of OpenTDB questions. Since 2026-12-28 also: a preview image for links (`og:image`; it bloats the chat), an archive of past quizzes, full statistics per category, a "System" theme, fewer icon packs, ordering questions by difficulty, a longer pause after an answer, changes to the question screen's layout, playing offline, a colour per category (the icons are colourful enough), and a new typeface or the logo's Q in the name.
- **Keep it minimal.** Show the owner a picture before changing how something looks.
- **Network:** cloud containers can't reach `opentdb.com` (`the-trivia-api.com` is allowed in the Quizle environment). Run anything that calls a question source through the GitHub Action (`workflow_dispatch` on the phase's branch).
- **Caching:** never give a long cache to a file that changes under the same name (`vercel.json`). Phones that got `style.css` with a one-year cache in autumn 2026 kept showing it in December.
- **Supabase:** Claude has no dashboard access. Write migrations under `supabase/migrations/`; the owner runs them.

## Summary

Phases 1–10 and the README refresh are done (short notes below). Phases 10–17 come from a full review on 2026-12-28.

| # | Phase | Branch | Model | Status |
|---|---|---|---|---|
| 10 | Streak, progress and midnight bugs | `fix/streaks-and-lost-answers` | Opus 5.6 | ✅ Done |
| 11 | Four weeks of questions, Food & Drink | `feat/question-stock` | Opus 5.6 | Next |
| 12 | Database backup | `chore/database-backup` | Opus 5.6 | Ready |
| 13 | Account in the settings, automatic save | `feat/account-and-auto-save` | Opus 5.6 | Ready |
| 14 | Phone back button | `feat/back-button` | Opus 5.6 | Ready |
| 15 | World Cup skin out, Inter self-hosted | `chore/lighter-page` | Sonnet 5.6 | Ready |
| 16 | A shape for the score on the results | `feat/results-shape` | Sonnet 5.6 | Waiting: ring or Q |
| 17 | Readable small text | `style/readable-text` | Sonnet 5.6 | Ready |

---

## Phase 11 — Four weeks of questions, Food & Drink

- Keep **28 days** ready instead of adding 7: a run after a missed week catches up by itself. Generator option (for example `--ready 28`), workflow, inventory threshold (warn under 21), README.
- **Add Food & Drink 🍕** (owner's decision): `food_and_drink` in `TTA_RULES` has 584 questions, 360 of them easy or medium. Needs an icon in all five packs and in `EMOJI_MAP`. Do it before the first 28-day fill, or it first shows up a month later.
- **Famous People** has 58 questions left. Recommended: feed it The Trivia API's questions tagged with world leaders, US presidents, monarchs, explorers, inventors and scientists (about 295, mostly from History, which can spare them). Otherwise retire it. **Ask the owner.**
- Simulated on 2026-12-28 with that day's banks and Food & Drink added, the categories run out in this order: Famous People April 2027, TV & Series September 2027, Technology October 2027, Food & Drink April 2028, Movies July 2028, the rest September–October 2028.

## Phase 12 — Database backup

- The definitions of `users` and `scores` exist only in the dashboard. Give the owner a query to run there and commit the result as a baseline schema (`supabase/schema.sql`), used by `supabase/tests/run.sh` instead of its stand-in if it fits.
- A weekly GitHub Action saves players, streaks and scores as a workflow artifact (90 days), and a script puts them back. It reads only what the publishable key can already read, so it needs no secrets.
- **Never the PINs** (owner's decision): the repository is public, and a `pin_hash` is as good as the PIN. After a disaster every player chooses a new one.

## Phase 13 — Account in the settings, automatic save

The owner's choice. The settings menu ends with "Playing as **Nikos** · Switch", then "Change PIN" and "Sign out"; without a player, "Sign in".

- **A signed-in player's score is saved by itself** when the quiz ends, and the results offer **View Leaderboard** right away. Without a player the button stays "Save to Leaderboard".
- If saving fails, the button goes back to "Save to Leaderboard", and the next visit tries again.
- Reuse the save flow's panels for signing in and switching, without a score to save. Keep the menu small.
- A saved score can't move to another player: the publishable key can't change or delete scores. So whoever borrows the phone switches *before* the end; switching on the results counts from the next quiz. Say who it was saved as ("Saved as Nikos").
- Changing a PIN needs a new database function that checks the old one, with the same lock as `check_pin()`.
- After signing out the header shows 0 and the next quiz starts a new streak: the old one stays with its player (`quizle_streak_user`, see phase 10).

## Phase 14 — Phone back button

Use the History API, so that back goes to the previous screen (past week → past weeks → leaderboard → results) instead of leaving the page, and closes the settings menu if it's open. The buttons on the page go through the same path. Back during a game goes to the start screen and keeps the progress. Test it in the installed app on Android too.

## Phase 15 — World Cup skin out, Inter self-hosted

- Remove the World Cup edition: `js/editions.js`, its CSS, `assets/favicon-worldcup.png`, the favicon and manifest swap in `applyEditions()`, and the settings only it used (`leaderboardIcon`, `hatTricks`, `favicon`, `dotMarks`), with their tests and README lines. The 100-Day Edition stays as the template.
- Serve Inter from `assets/fonts/` (variable `woff2`; Latin, Latin Extended and Greek, for player names) with its OFL licence in `THIRD_PARTY_NOTICES.md`. Compare screenshots before and after: nothing may look different. Drop the Google Fonts links.

## Phase 16 — A shape for the score on the results

The abstract ◆ ◈ ◇ ○ goes and no message takes its place. Instead, a shape of one piece per question with the score in the middle (it replaces the big score too). **Ask the owner which:** they first picked the ring, then asked to see the Q with more scores.

- **Ring:** green or red pieces in the order they were answered. Right and wrong differ only by colour here; the rows below keep their ✓ and ✗. A score from another device has no answers to show: fill it in proportion.
- **Q:** the logo's Q, with as many pieces in the accent colour as there were right answers, clockwise from its tail.
- **Keep it small:** the whole results card, down to the countdown, must fit without scrolling wherever it does today. Check 390×664 (an iPhone with Safari's bars) and 360×640.
- The 100-day edition has 14 pieces. Give the shape one text for screen readers.

## Phase 17 — Readable small text

- Nothing under 12px; tab names, "Question 1 of 3" and the statistics labels grow by 1–2px.
- **Carefully** (owner's words): no text may wrap onto a new line that doesn't today. Compare 320, 360 and 390px, with the longest names ("General Knowledge", "Famous People", "Art & Culture").
- Progress dots 8px, with a grey for the ones to come that shows on the active tab in both themes. A wrong answer stays a ring, so it doesn't differ by colour alone.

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
- **10 — streaks, lost answers, midnight:** the device's streak now remembers whose it is (`quizle_streak_user`; `''` for nobody), and `syncStreak()` in `js/progress.js` is the only place that reconciles it with the database. An answer moves the game on in the state at once; only the screen waits (`js/quiz.js`). A page left open past midnight opens the new quiz when that loses nothing (`canLeave()` in `js/next-quiz.js`), and always when the reminder is tapped. `theme-color` follows the theme.
- **After phases 1–9 (2026-12-28):**
  - **Sign in by name** for players the save list hides after 30 days without a score.
  - **Daily reminder:** `js/reminder.js`, `sw.js`, the `daily-reminder` Edge Function and `push_subscriptions`; setup and how to test on real phones in the README. Tried on an iPhone and an Android phone. The function runs with "Verify JWT" off on purpose: `claim_due_reminders()` decides who gets a reminder. Android can show it some minutes late when the phone is idle; `Urgency: high` in the function is the next thing to try if that bothers anyone.
  - **Publishable key** instead of the old anon key, which Supabase is retiring. The old keys can be disabled in the dashboard once this version is live.
  - **Leaderboards** load ahead and refresh in the background (`showRows()` in `js/leaderboard.js`).
  - **Buttons and links:** which style to use when is in `docs/DESIGN.md`.
