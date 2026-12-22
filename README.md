# Quizle

🎮 **Quizle** is a daily, minimalist trivia quiz inspired by Wordle.

Every day there are **9 questions in 3 categories**, the same for everyone. You get one go per day: keep your streak, compare scores on the leaderboard and share a spoiler-free emoji grid with friends.

🌐 **Live at [quizle.me](https://quizle.me)**

<img src="assets/apple-touch-icon-180.png" alt="Quizle logo" width="120" height="120">

## ✨ Features

- **One quiz a day:** 3 categories × 3 questions, one category at a time, no going back. A new quiz starts at midnight `Europe/Athens` time for every player. A refreshed page resumes where you left off.
- **Streaks:** the 🔥 counter in the header grows each day you finish the quiz and drops to 0 once you miss a whole day.
- **Results and sharing:** your score per category, then a Wordle-style emoji grid to share (Web Share API, with a copy-to-clipboard fallback).
- **Leaderboards:** save your score with a username and a 4-digit PIN to appear on the daily, weekly and past-week leaderboards. The quiz itself never depends on the leaderboard: it stays playable when Supabase can't be reached.
- **Statistics:** 📊 in the header opens a Wordle-style stats screen: games played, average score, the 0–9 score distribution with today's score highlighted, current and best streak, and your best and worst category. It counts this device's games; for signed-in players, scores saved from other devices count too (categories come from this device only, since Supabase keeps just each day's total). Special-edition days count as played but stay out of the average and the distribution.
- **Accessible:** playable by keyboard only (Tab and Enter, or `1`–`4` / `A`–`D` to answer). Right and wrong answers show ✓/✗, not only colour; questions, answers and screen changes are announced to screen readers; colours meet WCAG AA contrast in both themes; animations stop with `prefers-reduced-motion`. Lighthouse accessibility score: 100.
- **Themes and icon packs:** light and dark mode, and five icon packs to cycle through: four SVG sets (`2-tone-color`, the default, `2-tone`, `filled`, `sketch`) and native `emoji`.
- **Installable:** a web app manifest with regular and maskable icons, so it can be added to a phone's home screen.
- **Special editions:** themed days for milestones and events (see [Special editions](#-special-editions)).

## 💸 Free by design

Quizle runs only on free services, with no credit card anywhere: Vercel for hosting, Supabase's free plan for scores, GitHub Actions for the weekly question pipeline, and two question sources that need no account or API key. There are no paid APIs and no LLM-generated questions.

The Trivia API's questions are licensed for **non-commercial use only** (CC BY-NC 4.0), so **Quizle must stay non-commercial**: no ads and no paid features.

## 🛠️ Tech stack

- **Frontend:** vanilla HTML, CSS and JavaScript as native ES modules: no framework, no bundler, no build step. Mobile first. `js/main.js` is the entry point (see [Project layout](#-project-layout)).
- **Database:** Supabase (free plan), reached with the public anon key. `supabase-js` is loaded on demand from jsDelivr, pinned to an exact version and checked with Subresource Integrity.
- **Question pipeline:** Node.js scripts, run weekly by GitHub Actions.
- **Question sources:** [Open Trivia Database](https://opentdb.com) (CC BY-SA 4.0) and [The Trivia API](https://the-trivia-api.com) (CC BY-NC 4.0), credited at the foot of the Statistics screen.
- **Hosting:** Vercel, with Vercel Web Analytics and Speed Insights.

## 🚀 Running locally

Node.js 22.12 or newer is needed for the scripts and tests; the app itself is static files.

```bash
git clone https://github.com/radowing/Quizle.git
cd Quizle
npm install          # dev tools only: ESLint, Playwright, axe-core and supabase-js for the tests
npm run serve        # http://localhost:4173
```

Any static file server works too. The app uses ES modules, so open it over HTTP, not `file://`.

To clear your local progress while testing, add `?reset=1` to the URL: `http://localhost:4173/?reset=1`.

### Tests and lint
```bash
npm run lint         # ESLint
npm test             # unit tests (node:test): dates, streaks, scores, share text, editions, statistics, question store, The Trivia API collector
npm run test:e2e     # Playwright: a full day, editions, failure states, leaderboards and sign-in (mocked Supabase), statistics, accessibility (axe-core on every screen, light and dark) and a keyboard-only game
npm run check        # all of the above
```
The first `test:e2e` run may need `npx playwright install chromium`. `bash supabase/tests/run.sh` tests the SQL migrations on a local PostgreSQL (see [Testing migrations locally](#testing-migrations-locally)). `.github/workflows/ci.yml` runs all of these, plus the question validator, on every push and pull request.

### App version
`version.json` is the only place the app version lives. Bump it when a release must reach players who have the app installed: on their next visit the page sees the new version and reloads once. JavaScript, CSS and question files are served with `must-revalidate` (see `vercel.json`), so no `?v=` query strings are needed.

## 🗂️ Project layout

**The app** (`index.html`, `css/style.css`, `js/`):

| File | What it does |
|---|---|
| `js/main.js` | Entry point: event wiring, theme and icon pack toggles, keyboard answers, version check |
| `js/quiz.js` | Loads the day's questions, applies editions, picks the right screen, runs the quiz |
| `js/config.js` | Constants (timings, Supabase settings) |
| `js/dates.js` | Date helpers in `Europe/Athens`, shared with the Node scripts |
| `js/state.js` | In-memory game state and score helpers |
| `js/storage.js` | Everything kept in `localStorage` |
| `js/progress.js`, `js/streak.js` | Saving progress; streak rules and their Supabase sync |
| `js/supabase.js` | Lazy Supabase client and shared queries |
| `js/leaderboard.js` | Daily, weekly and past leaderboards (computed by SQL functions) |
| `js/save-flow.js` | Choosing or creating a player, PIN check, saving the score |
| `js/stats.js`, `js/stats-screen.js` | Statistics: the calculations (pure functions) and the screen |
| `js/editions.js` | Special editions and skins, as data |
| `js/share.js` | Share text and the share/copy action |
| `js/icons.js` | Icon packs (`assets/packs/*.svg` and emoji) |
| `js/render/*.js` | Header, intro, game and results screens, static icon slots |
| `js/ui.js` | DOM helpers: screens and focus, toasts, screen-reader announcements, escaping |

**Everything else:**

| Path | What it holds |
|---|---|
| `questions/` | One file per day, `YYYY-MM-DD.json` (see [Questions](#-questions)) |
| `bank/` | The local question banks the generator reads |
| `scripts/` | The question pipeline: `build-bank.js`, `build-bank-tta.js`, `generate-questions.js`, `validate-questions.js`, `inventory.js`, and their shared code in `scripts/lib/` |
| `scripts/legacy/` | Old scripts kept for reference: the original Gemini generator (needs a paid API key) and the one-off 100-day edition generator |
| `supabase/` | SQL migrations, data checks and the migration tests |
| `tests/` | Unit tests (`tests/unit/`) and Playwright tests (`tests/e2e/`) |
| `assets/` | App icons and the SVG icon packs |
| `docs/PLAN.md` | The improvement plan and notes on finished phases |

## 🧠 Questions

### Sources
Questions come from two free sources, each kept as a local bank so that making a new day needs no network:

- **[Open Trivia Database](https://opentdb.com)** (CC BY-SA 4.0): `scripts/build-bank.js` downloads every multiple-choice question of every category and difficulty into `bank/opentdb.json`. OpenTDB allows one request every 5 seconds, so a full run takes about ten minutes.
- **[The Trivia API](https://the-trivia-api.com)** (CC BY-NC 4.0): `scripts/build-bank-tta.js` collects its English multiple-choice questions into `bank/the-trivia-api.json`. Without a key the API only serves random questions (up to 50 a request, 20 requests every 5 seconds), so the script works one category × difficulty at a time: it asks how many questions there are and draws until it has them all, or draws stop finding new ones. It remembers the API's count for every finished bucket and skips unchanged buckets next time, so a weekly run only fetches what is new.

Both banks store one question per line, each with a stable id (a hash of its normalized text). Both scripts need network access to their source, so they run in the GitHub Action.

### Daily files
`questions/YYYY-MM-DD.json` is what the app loads:

```json
{
  "date": "2026-12-22",
  "categories": [
    {
      "name": "Geography",
      "emoji": "🌍",
      "questions": [
        { "q": "What is the capital of Wales?", "options": ["Cardiff", "Gloucester", "Swansea", "Chester"], "answer": 0, "source": "tta" }
      ]
    }
  ]
}
```

`answer` is the index of the right option. `source` (`opentdb` or `tta`) records where the question came from; the app ignores it.

### Categories
`scripts/lib/categories.js` lists the Quizle categories and what they draw from:
- OpenTDB category ids per Quizle category (e.g. Art & Culture = Art + Books + Musicals & Theatres + Mythology).
- `TTA_RULES`: ordered rules that sort The Trivia API's questions by their category and tags. For example, `film_and_tv` with the `topic:film` tag goes to Movies, the rest of `film_and_tv` to TV & Series, any `animal:` tag to Science. The Trivia API's Food & Drink questions are not used yet.
- Easy and medium questions are preferred; `hard` is used only by the categories that list it.
- `retired: true` stops a category from being picked; old days keep showing it. Mythology and Animals are retired, and their questions go to Art & Culture and Science.

### Rules for a new question
`scripts/generate-questions.js` picks questions from both banks and only writes one if:
- **it is not a repeat:** every question already in `questions/*.json` counts as used. Questions are compared after normalization (case, punctuation, accents and spacing are ignored);
- **it is not a near duplicate:** a question whose words overlap 80% or more (Jaccard similarity) with a used question is skipped, across sources;
- **its answer is not a recent one:** the same correct answer is not used again within 60 days (small numbers such as "3" are exempt; years still count).

Categories are picked for variety: yesterday's are avoided, and the rest are weighted by how long ago they were last used. A category with nothing usable left is skipped for the run, never filled with a repeat.

`--repair-from DATE` rewrites only the files on or after that date: a question that breaks a rule is replaced from the same category when possible, otherwise the whole category is swapped. Days already played are never changed.

### Weekly GitHub Action
`.github/workflows/generate-questions.yml` runs every **Monday at 06:00 UTC**, on `main` only. Each run:
1. updates both question banks and commits them if they changed (if a source is down, its existing bank is used and the run is marked failed at the end),
2. repairs upcoming days (from tomorrow, `Europe/Athens`),
3. appends 7 new days,
4. validates every file with `scripts/validate-questions.js` and commits only if validation passes,
5. writes the inventory (`scripts/inventory.js`) to the job summary,
6. fails (so GitHub sends a notification) if anything above reported a problem, fewer than 7 upcoming days are ready, or an active category has less than 4 weeks of questions left. That last one is the cue to retire or merge the category in `scripts/lib/categories.js`.

It can also be started by hand from the **Actions** tab (`workflow_dispatch`), on any branch, with the number of days (`0` for none), the repair start date (`none` to skip) and whether to update the banks.

### By hand
No API key is needed.
```bash
node scripts/generate-questions.js                         # append 7 days (default)
node scripts/generate-questions.js --days 28               # append 28 days
node scripts/generate-questions.js --repair-from tomorrow  # fix upcoming days only
node scripts/validate-questions.js                         # structure, repeat, near-duplicate and answer checks
node scripts/inventory.js --all                            # unused questions and weeks left per category
node scripts/build-bank.js                                 # rebuild the OpenTDB bank (needs opentdb.com)
node scripts/build-bank-tta.js                             # update The Trivia API bank (needs the-trivia-api.com)
```

## 🎉 Special editions

Editions are data in `js/editions.js`: their dates, a URL parameter to preview them on any day, a body class for their CSS, and settings for the share text and results. To add one, add an entry there, CSS scoped to its body class in `css/style.css`, and any elements it shows in `index.html`.

### ✦ 100-Day Edition
Ran on **July 4, 2026** to celebrate 100 days of Quizle:
- **14 questions**, one from each of the 14 categories Quizle had then.
- A gold and amber skin, a header badge and an intro banner.
- A compact share grid (3 categories per row).
- Preview it with `?edition100day=1` (add `&reset=1` to clear earlier test progress). Scores and streaks are not saved in preview mode.

### ⚽ World Cup skin
Ran from **July 13 to July 20, 2026**: a background, favicon, trophies and share emoji (⚽ and 🧤), and a "Hat-tricks" line for perfect categories in the share text. Preview it with `?worldcup=1`.

## 🗄️ Supabase

Scores, players and streaks live in Supabase (free plan). The app talks to it with the public anon key.

- **Tables** (created in the Supabase dashboard, not in git): `users` (`id`, `username`, `username_normalized`, `pin_hash`, `created_at`, `streak`, `streak_last`, plus `pin_failures` and `pin_locked_until` from the PIN migration) and `scores` (`id`, `user_id`, `score`, `played_at`).
- **PINs** are checked in the database by `check_pin(username_normalized, pin_hash)`. The anon key cannot read or change `pin_hash`, and 5 wrong PINs in a row lock a player's sign-in for 15 minutes. With the anon key, `users` exposes only `id`, `username`, `username_normalized`, `created_at`, `streak` and `streak_last`, and accepts new players and streak updates; `scores` can be read and inserted but not changed or deleted. Players are otherwise trusted: scores and streaks are written by the browser.
- **Leaderboards** are computed in the database by `daily_leaderboard(day)`, `weekly_leaderboard(monday)`, `past_week_winners(current_monday)` and `active_users(days, today)`. They return ranked rows (`rank()`: ties share a rank), so the app never downloads the whole `scores` table and never hits PostgREST's 1000-row limit.

### Running a migration
Migrations are plain SQL files in `supabase/migrations/`, applied by hand in the SQL editor, oldest first. Each one is safe to run again.

1. Open the project in the [Supabase dashboard](https://supabase.com/dashboard) → **SQL Editor** → **New query**.
2. Paste the whole migration file and press **Run**.
3. Deploy (merge) the app version that needs it.

Notes for the two migrations so far:
- `20261222000000_leaderboard_functions.sql`: messages such as `Added unique (user_id, played_at) to scores.` are expected. A `WARNING` about player-days with more than one score means duplicates were found; the migration still works. Afterwards, run `supabase/checks/leaderboard_checks.sql` the same way: every row should show `ok = true` and `mismatches = 0`.
- `20261223000000_protect_pins.sql`: merge the app version that calls `check_pin` right after running it (in between, players who are not signed in can't sign in). To check it worked, both of these should fail with `permission denied` (the anon key is in `js/config.js`):
  ```bash
  curl "https://<project>.supabase.co/rest/v1/users?select=pin_hash" -H "apikey: <anon key>"
  ```
  ```bash
  curl -X PATCH "https://<project>.supabase.co/rest/v1/users?username_normalized=eq.<name>" -H "apikey: <anon key>" -H "Content-Type: application/json" -d '{"pin_hash":"x"}'
  ```

### Testing migrations locally
`bash supabase/tests/run.sh` builds a stand-in schema (`supabase/tests/schema.sql`) twice, with uuid/date and bigint/text columns, seeds more than 1000 scores, runs every migration twice, and checks the results with `supabase/tests/assertions.sql`, `supabase/tests/pin_assertions.sql` (privileges and the PIN lock) and the checks file. It needs `psql` and a PostgreSQL server reachable through the usual `PG*` variables; CI uses a `postgres:15` service.

## 🤖 About this project

Quizle was built with **Antigravity**, an agentic coding assistant, mainly using the **Claude** and **Gemini** models, and has since been developed further with **Claude Code**.

## 🤝 Contributing

Quizle is a daily learning and practice sandbox, but forks and pull requests are welcome: new game modes, a tighter core loop or a better UI. Please keep it free and non-commercial (see [Free by design](#-free-by-design)).

## 📄 License

The code is MIT licensed (see `package.json`). The questions keep their sources' licences: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) for the Open Trivia Database and [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) for The Trivia API.
