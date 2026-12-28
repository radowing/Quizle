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

Phases 1–15 and the README refresh are done (short notes below). Phases 10–17 come from a full review on 2026-12-28.

| # | Phase | Branch | Model | Status |
|---|---|---|---|---|
| 10 | Streak, progress and midnight bugs | `fix/streaks-and-lost-answers` | Opus 5.6 | ✅ Done |
| 11 | Four weeks of questions, Food & Drink | `feat/question-stock` | Opus 5.6 | ✅ Done |
| 12 | Database backup | `chore/database-backup` | Opus 5.6 | ✅ Done |
| 13 | Account in the settings, automatic save | `feat/account-and-auto-save` | Opus 5.6 | ✅ Done |
| 14 | Phone back button | `feat/back-button` | Opus 5.6 | ✅ Done |
| 15 | World Cup skin out, Inter self-hosted | `chore/lighter-page` | Sonnet 5.6 | ✅ Done |
| 16 | The Q as the score on the results | `feat/results-q` | Sonnet 5.6 | Next |
| 17 | Readable small text | `style/readable-text` | Sonnet 5.6 | Ready |

---

## Phase 16 — The Q as the score on the results

The abstract ◆ ◈ ◇ ○ goes and no message takes its place. Instead, the logo's **Q** (owner's decision), made of one piece per question: as many in the accent colour as there were right answers, clockwise from the tail, the rest grey, and the score in the middle (it replaces the big score too).

- **Keep the ring as an alternative** the owner may switch to later: green or red pieces in the order they were answered. Build both and choose with one constant in `js/config.js`; no setting for players. The ring needs answers, so a score from another device fills it in proportion.
- **Keep it small:** the results must fit without scrolling wherever they do today. In the mock-up a 104px shape with an 18px gap in the card (instead of 24px) just fits 390×664 and 360×640. Without a signed-in player and with one, light and dark.
- The 100-day edition has 14 pieces. Give the shape one text for screen readers.
- **The mock-up the owner approved**, in the units of the splash logo (centre 256, 254): arcs of radius 98.
  - Q: `viewBox="138 136 242 250"`, stroke 34, a gap of 0.07 rad between pieces and 0.62 rad for the tail, centred at 45° (bottom right). Filled `--clr-accent`, the rest `--clr-border-hv`. Tail `M312 291L377 354L347 384L283 321z` in the accent colour at every score, with a 9-unit outline in `--clr-surface`.
  - Ring: `viewBox="144 142 224 224"`, stroke 24, a gap of 0.09 rad, starting at the top. `--clr-correct` and `--clr-wrong`.
  - Score at 1.45rem in `--clr-text`, centred on the circle. The title goes under the shape.

## Phase 17 — Readable small text

- Nothing under 12px; tab names, "Question 1 of 3" and the statistics labels grow by 1–2px.
- **Carefully** (owner's words): no text may wrap onto a new line that doesn't today. Compare 320, 360 and 390px, with the longest names ("General Knowledge", "Famous People", "Art & Culture").
- The sizes in the mock-up the owner approved: tab names, letters, statistics labels and the note under them 0.78rem; "Question 1 of 3", "2 / 9" and the numbers beside the bars 0.82–0.84rem; category name and answers 0.95rem.
- Progress dots 8px, 5px apart, with `--clr-text-muted` at 50% for the ones to come, which shows on the active tab in both themes. A wrong answer stays a ring, so it doesn't differ by colour alone.

---

## Done phases (short notes for later phases)

- **1–2:** repeated questions and quick fixes.
- **3 — question bank:** all of OpenTDB is in `bank/opentdb.json`, rebuilt weekly; `scripts/generate-questions.js` reads only the banks (no repeats, near duplicates or answers used within 60 days). Category mapping: `scripts/lib/categories.js`. When the Action fails for a category, retire or merge it there.
- **4 — modules, tests, lint:** native ES modules (`js/main.js`, layout in the README), ESLint, `node:test` unit tests, Playwright smoke tests (`tests/e2e/helpers.js` mocks Supabase), CI in `.github/workflows/ci.yml`.
- **5 — leaderboard in SQL:** `daily_leaderboard`, `weekly_leaderboard`, `past_week_winners`, `active_users` (`SECURITY INVOKER`, need anon read of `scores` and `users.id, users.username`). Migrations are tested in CI by `supabase/tests/run.sh`.
- **6 — protect PINs (light, owner's choice for 3 players):** `check_pin()` checks the PIN in the database with a 15-minute lock after 5 wrong tries; column grants hide `pin_hash` and stop anon updates of anything but streaks and any change to scores. No sessions or bcrypt: players stay trusted and nobody re-enters their PIN. Signed-in Supabase data for Phase 8: `users.streak, streak_last` and `scores` stay readable.
- **7 — accessibility and assets:** Lighthouse accessibility 94 → 100; `tests/e2e/accessibility.spec.js` runs axe-core on every screen (light and dark) and plays a keyboard-only game, so keep it green when changing the UI (new text colours: use `--clr-text-muted`, not `--clr-text-dim`). Icons: `assets/favicon-32.png`, `apple-touch-icon-180.png`, `icon-192/512.png`, `icon-maskable-192/512.png`.
- **8 — player stats:** `js/stats.js` (pure, unit-tested) and `js/stats-screen.js`; category names per day are cached in `quizle_day_categories` (saved at finish, older days read once from `questions/`). A new UI icon needs a symbol in all five SVG icon packs (`assets/packs/`) plus `EMOJI_MAP`; `tests/unit/icons.test.mjs` checks it.
- **9 — second source:** The Trivia API (free, no key, CC BY-NC 4.0: **Quizle must stay non-commercial**) in `bank/the-trivia-api.json`, collected by `scripts/build-bank-tta.js` (random draws per category × difficulty; unchanged buckets are skipped) in the weekly Action; `TTA_RULES` in `categories.js` sorts it by category and tags; credits on the Statistics screen.
- **Final — README and public release:** README rewritten in the first person and checked against the code, with screenshots (`docs/screenshots/`, light and dark). Added `LICENSE` (MIT) and `THIRD_PARTY_NOTICES.md` (question licences, Phosphor Icons' MIT notice for the SVG packs); removed `scripts/legacy/`; no secrets in the files or the history (the Supabase key in `js/config.js` is public by design). Keep the README in step when something changes.
- **10 — streaks, lost answers, midnight:** the device's streak now remembers whose it is (`quizle_streak_user`; `''` for nobody), and `syncStreak()` in `js/progress.js` is the only place that reconciles it with the database. An answer moves the game on in the state at once; only the screen waits (`js/quiz.js`). A page left open past midnight opens the new quiz when that loses nothing (`canLeave()` in `js/next-quiz.js`), and always when the reminder is tapped. `theme-color` follows the theme.
- **11 — question stock:** the weekly run keeps 28 days ready (`--ready`), and the inventory complains under 21, so a new category first shows up about a month after it's added. Food & Drink 🍕 added. Famous People gets no questions from the other categories (owner's decision): it's marked `lastRun` in `categories.js` and runs out around April 2027. **Then retire it.** TV & Series follows around September 2027 and Technology in October 2027.
- **12 — database backup:** `backup-database.yml` saves players, streaks and scores every Monday as an artifact (90 days), never the PINs (the repository is public, and a `pin_hash` is as good as the PIN). `scripts/restore-database.js` turns one into SQL. `supabase/schema.sql` has the two tables made in the dashboard; with the migrations it matches production exactly (`checks/describe_tables.sql` shows either). A new column players would miss goes in `TABLES` in `scripts/lib/backup.js`. Both ids are `uuid`, `scores.played_at` is a `date`, `users.streak_last` is text.
- **13 — account, automatic save:** `js/score.js` saves a signed-in player's score when the quiz ends. A score that can't be saved waits in `quizle_pending_saves` with its player's id, and later visits save it. The settings have Switch, Change PIN and Sign out (`js/save-flow.js`), and `change_pin()` needs `20261228020000_change_pin.sql`. A saved score never moves to another player: whoever borrows the phone switches before the end.
- **14 — back button:** every screen above home is an entry in the browser's history (`js/nav.js`). Open one with `openView()` and leave it with `goBack()` or `goToHome()`; calling `showScreen()` alone leaves the back button behind. A new screen needs a view in `initNav()` in `js/main.js`. The settings menu isn't an entry: `CloseWatcher` closes it on Android.
- **15 — lighter page:** the World Cup skin and the settings only it used are gone; the 100-Day Edition is the template. Inter comes from `assets/fonts/` (the same files as Google Fonts). They are cached for a year, so a new version needs a new file name.
- **After phases 1–9 (2026-12-28):**
  - **Sign in by name** for players the save list hides after 30 days without a score.
  - **Daily reminder:** `js/reminder.js`, `sw.js`, the `daily-reminder` Edge Function and `push_subscriptions`; setup and how to test on real phones in the README. Tried on an iPhone and an Android phone. The function runs with "Verify JWT" off on purpose: `claim_due_reminders()` decides who gets a reminder. Android can show it some minutes late when the phone is idle; `Urgency: high` in the function is the next thing to try if that bothers anyone.
  - **Publishable key** instead of the old anon key, which Supabase is retiring. The old keys can be disabled in the dashboard once this version is live.
  - **Leaderboards** load ahead and refresh in the background (`showRows()` in `js/leaderboard.js`).
  - **Buttons and links:** which style to use when is in `docs/DESIGN.md`.
