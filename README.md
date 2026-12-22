# Quizle

🎮 **Quizle** is a daily, minimalist trivia quiz game inspired by Wordle. 

Players are given **9 questions** spread across **3 different categories** each day. You have one chance per day to test your knowledge, keep up your streak, and share your results with friends using a spoiler-free emoji grid.

🌐 **Live at [quizle.me](https://quizle.me)**

<img src="assets/apple-touch-icon-180.png" alt="Quizle logo" width="120" height="120">

## ✨ Key Features

- **Daily Challenges:** A fresh set of 9 trivia questions (3 categories) available every day, anchored to `Europe/Athens` time so all players stay in sync.
- **Progress Persistence:** Answers and streaks are saved in your browser's `localStorage`, so you can leave the page and come back without losing your progress. For signed-in players, scores and streaks are also stored in Supabase.
- **Leaderboards:** Sign in with a username and 4-digit PIN to save your score and see daily, weekly and past-week leaderboards. The quiz stays playable when Supabase or its library can't be reached.
- **Statistics:** A Wordle-style stats screen (📊 in the header, next to the leaderboard): games played, average score, the 0–9 score distribution with today's score highlighted, current and best streak, and your best and worst category. It uses this device's games; for signed-in players, scores saved from other devices count too (categories come from this device only, as Supabase keeps only each day's total). Special-edition days count as played but stay out of the average and distribution.
- **Emoji Sharing:** Built-in sharing feature generates a Wordle-style spoiler-free emoji grid, utilizing Native Web Share API with a clipboard fallback.
- **Accessible:** Playable by keyboard only (Tab/Enter, or keys `1`–`4` / `A`–`D` to answer). Right and wrong answers show ✓/✗, not only colour; answers, questions and screen changes are announced to screen readers; colours meet WCAG AA contrast in light and dark modes; animations are turned off with `prefers-reduced-motion`. Lighthouse accessibility score: 100.
- **Themes & Icon Packs:** Choose from sleek light and dark modes, and cycle through five icon packs: four SVG sets (`2-tone`, `2-tone-color`, `filled`, `sketch`) and native `emoji`.
- **Question Generation:** The whole **Open Trivia Database** (free, no API key required) is kept as a local question bank (`bank/opentdb.json`). `scripts/generate-questions.js` picks unused questions from it, avoiding repeats, near duplicates and recently used answers, and writes daily JSON files under `questions/YYYY-MM-DD.json`.
- **Automated Workflows:** A scheduled GitHub Action runs every Monday on `main`: it rebuilds the bank, generates 7 new daily files and reports how many weeks of questions each category has left. Can also be triggered manually from any branch via `workflow_dispatch`.
- **Vercel Analytics:** Built-in integration for simple, privacy-friendly site analytics.

## 🎉 Special Editions

Quizle supports custom theme-decorated editions for milestone celebrations and special events. Editions are data in `js/editions.js` (dates, preview parameter, body class, share and result settings); to add one, add an entry there plus CSS scoped to its body class.

### ✦ 100-Day Celebration Edition
To celebrate the milestone of 100 days of daily trivia, a special edition ran on **July 4, 2026**:
- **Expanded Gameplay:** Answer **14 questions** across **14 distinct categories** (all categories in the system) with exactly **1 question per category**.
- **Celebratory Skin:** A warm, elegant gold and amber color scheme, custom header badge, and intro banner.
- **Compact Sharing:** Displays final scores with an ultra-compact emoji sharing grid (3 categories per row).
- **Preview Parameter:** During local testing, you can preview this layout on any date by appending `?edition100day=1` (add `&reset=1` to clear previous test progress). Scores and streaks are not saved in preview mode.

### ⚽ World Cup Skin
A visual skin (background, favicon, share emoji and result icons) that ran from **July 13 to July 20, 2026**. Preview it with `?worldcup=1`.

## 🛠️ Tech Stack

- **Frontend:** Vanilla HTML5, CSS3 and JavaScript as native ES modules (no bundler, no build step), mobile-first design. `js/main.js` is the entry point; see [Code layout](#-code-layout).
- **Database:** Supabase (free tier). `supabase-js` is loaded on demand from jsDelivr, pinned to an exact version with Subresource Integrity.
- **Backend/CI:** Node.js, GitHub Actions (for automated content pipelines).
- **Question Source:** [Open Trivia Database](https://opentdb.com) (free, CC BY-SA 4.0).
- **Hosting:** Vercel.

## 🚀 Running Locally

Node.js 22.12+ is needed for the scripts and tests; the app itself is static files.

```bash
git clone https://github.com/radowing/Quizle.git
cd Quizle
npm install          # dev tools only: ESLint and Playwright
npm run serve        # http://localhost:4173
```

Any static file server works too (the app uses ES modules, so open it over HTTP, not `file://`).

### Resetting Progress
To clear your local progress and reset the daily quiz during testing, append `?reset=1` to the URL:
```
http://localhost:4173/?reset=1
```

### Tests and lint
```bash
npm run lint         # ESLint
npm test             # unit tests (node:test): dates, streak, scores, share text, editions, questions store, statistics
npm run test:e2e     # Playwright: intro → quiz → results → share text, editions, failure states, leaderboards and sign-in (mocked Supabase), accessibility (axe-core on every screen, light and dark), a keyboard-only game and the statistics screen
npm run check        # all of the above
```
The first `test:e2e` run may need `npx playwright install chromium`. `bash supabase/tests/run.sh` tests the SQL migrations on a local PostgreSQL (see below). The GitHub Action in `.github/workflows/ci.yml` runs all of these and the question validator on every push and pull request.

### App version
`version.json` is the only place the app version lives. Bump it when a release must reach players who have the app installed: on the next visit the page sees the new version and reloads once. JavaScript and CSS are served with `must-revalidate` (see `vercel.json`), so no `?v=` query strings are needed.

## 🗄️ Supabase

Scores, players and streaks live in Supabase (free tier). The app talks to it with the public anon key.

- **Tables** (created in the Supabase dashboard, not in git): `users` (`id`, `username`, `username_normalized`, `pin_hash`, `created_at`, `streak`, `streak_last`, plus `pin_failures` and `pin_locked_until` from the PIN migration) and `scores` (`id`, `user_id`, `score`, `played_at`).
- **PINs** are checked in the database by `check_pin(username_normalized, pin_hash)` (`supabase/migrations/20261223000000_protect_pins.sql`). The anon key cannot read or change `pin_hash`; after 5 wrong PINs in a row a player's sign-in is locked for 15 minutes. Of `users` the anon key can read only `id`, `username`, `username_normalized`, `created_at`, `streak` and `streak_last`, insert new players and update streaks; it can read and insert scores but not change or delete them. Players are trusted otherwise: scores and streaks are still written by the browser.
- **Leaderboards** are computed in the database by the functions in `supabase/migrations/20261222000000_leaderboard_functions.sql`: `daily_leaderboard(day)`, `weekly_leaderboard(monday)`, `past_week_winners(current_monday)` and `active_users(days, today)`. They return ranked rows (`rank()`: ties share a rank), so the app never downloads the whole `scores` table and never hits PostgREST's 1000-row limit.

### Running a migration
Migrations are plain SQL files in `supabase/migrations/`, applied by hand in the SQL editor, oldest first. Each one is safe to run again.

1. Open the project in the [Supabase dashboard](https://supabase.com/dashboard) → **SQL Editor** → **New query**.
2. Paste the whole migration file and press **Run**. Messages such as `Added unique (user_id, played_at) to scores.` are expected. A `WARNING` about player-days with more than one score means duplicates were found: the migration still works, but tell a maintainer.
3. Open another new query, paste `supabase/checks/leaderboard_checks.sql` and press **Run**. Every row should show `ok = true` and `mismatches = 0`. The `scores rows` line shows the table size: above 1000, the old app was already missing data in its past leaderboards.
4. Only then deploy (merge) the app version that uses the new functions.

The PIN migration (`20261223000000_protect_pins.sql`) goes the same way: run it, then merge the app version that calls `check_pin` right away (until then, players who are not signed in can't sign in; signed-in players are not affected). To check it worked, these should both fail with `permission denied` (the anon key is in `js/config.js`):
```bash
curl "https://<project>.supabase.co/rest/v1/users?select=pin_hash" -H "apikey: <anon key>"
```
```bash
curl -X PATCH "https://<project>.supabase.co/rest/v1/users?username_normalized=eq.<name>" -H "apikey: <anon key>" -H "Content-Type: application/json" -d '{"pin_hash":"x"}'
```

### Testing migrations locally
`bash supabase/tests/run.sh` builds a stand-in schema (`supabase/tests/schema.sql`) twice, with uuid/date and bigint/text columns, seeds more than 1000 scores, runs every migration twice and checks the results with `supabase/tests/assertions.sql`, `supabase/tests/pin_assertions.sql` (privileges and PIN lockout) and the checks file. It needs `psql` and a PostgreSQL server reachable through the usual `PG*` variables; CI uses a `postgres:15` service.

## 🗂️ Code layout

| File | What it does |
|---|---|
| `js/main.js` | Entry point: event wiring, theme and icon pack toggles, version check |
| `js/quiz.js` | Loads the day's questions, picks the right screen, runs the quiz |
| `js/config.js` | Constants (timings, Supabase settings) |
| `js/dates.js` | Date helpers, shared with the Node scripts |
| `js/state.js` | In-memory game state and score helpers |
| `js/storage.js` | Everything kept in `localStorage` |
| `js/progress.js`, `js/streak.js` | Saving progress; streak rules and Supabase sync |
| `js/supabase.js` | Lazy Supabase client |
| `js/editions.js` | Special editions and skins as data |
| `js/share.js` | Share text and the share/copy action |
| `js/stats.js`, `js/stats-screen.js` | Statistics: the calculations (pure functions) and the screen |
| `js/leaderboard.js` | Daily, weekly and past leaderboards (computed by SQL functions) |
| `js/save-flow.js` | Sign-in / register and saving the score |
| `js/render/*.js` | Header, intro, game and results screens, static icons |
| `js/icons.js` | Icon packs (`assets/packs/*.svg` and emoji) |
| `js/ui.js` | DOM helpers: screens, toasts, escaping |

## 🧠 Generating Questions

Questions are persisted as daily files under `questions/YYYY-MM-DD.json` and sourced from the [Open Trivia Database](https://opentdb.com) (CC BY-SA 4.0). Generation works in two steps:

1. **Question bank.** `scripts/build-bank.js` downloads every multiple-choice question of every OpenTDB category and difficulty into `bank/opentdb.json`, one question per line, each with a stable id (a hash of its normalized text). This needs `opentdb.com`, so it runs in the GitHub Action.
2. **Daily files.** `scripts/generate-questions.js` reads only the bank (no network) and writes new days. 28 days take well under a second.

Quizle categories and the OpenTDB categories they draw from are set in `scripts/lib/categories.js` (e.g. Art & Culture = Art + Books + Musicals & Theatres). Easy and medium questions are preferred; `hard` is allowed only for the categories that list it. A category can be retired there with `retired: true`.

### Rules for a new question
- **No repeats:** every question already in `questions/*.json` counts as used. Questions are compared after normalization (case, punctuation, accents and spacing are ignored).
- **No near duplicates:** a question whose words overlap 80% or more (Jaccard similarity) with a used question is skipped.
- **No repeated answers:** the same correct answer is not used again within 60 days (small numbers such as "3" are exempt; years still count).
- **Category variety:** yesterday's categories are avoided; the rest are weighted by how long ago they were last used. A category with nothing usable left is skipped, never filled with a repeat.
- **Repairs:** `--repair-from` rewrites only files on or after the given date. A question that breaks a rule is replaced from the same category when possible, otherwise the whole category is swapped. Past days (already played) are never changed.

### Automatic (GitHub Action)
The workflow in `.github/workflows/generate-questions.yml` runs every **Monday at 06:00 UTC**, on `main` only. Each run:
1. rebuilds the question bank and commits it if it changed (if OpenTDB is down, the existing bank is used and the run is marked failed at the end),
2. repairs upcoming days (from tomorrow, `Europe/Athens`),
3. appends 7 new daily files,
4. validates every file with `scripts/validate-questions.js` and commits only if validation passes,
5. writes the inventory (`scripts/inventory.js`) to the job summary,
6. fails the run (so GitHub sends a notification) if anything above reported a problem, fewer than 7 upcoming days are ready, or an active category has less than 4 weeks of questions left.

It can also be triggered manually from the **Actions** tab via `workflow_dispatch`, on any branch, with the number of days (`0` for none), the repair start date (`none` to skip) and whether to rebuild the bank as inputs.

### Manual (local)
No API key needed. Node.js 22.12+ required.
```bash
node scripts/generate-questions.js                         # appends 7 days (default)
node scripts/generate-questions.js --days 28               # appends 28 days
node scripts/generate-questions.js --repair-from tomorrow  # fixes upcoming days only
node scripts/validate-questions.js                         # structure, repeat, near-duplicate and answer checks
node scripts/inventory.js --all                            # unused questions and weeks left per category
node scripts/build-bank.js                                 # rebuilds the bank (needs access to opentdb.com)
```

### Legacy scripts
`scripts/legacy/` keeps scripts that are no longer used, for reference: the original Gemini generator (`generate-gemini.js`, needs a paid API key and targets the old single-file format) and the one-off 100-day edition generator (`generate-edition-100day.js`).

## 🤖 About this Project

This project was built from top to bottom with **Antigravity**, an agentic coding assistant, primarily using the **Claude** and **Gemini** models to design, develop, and iterate on its codebase.

## 🤝 Contributing

This project is a daily learning and practice sandbox, but forks and PRs are welcome if you want to add new game modes, tighten the core loop, or refine the UI!

### License
MIT
