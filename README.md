# Quizle

<img src="assets/apple-touch-icon-180.png" alt="Quizle logo" width="96" height="96" align="right">

Quizle is a small daily trivia game I've been building for fun, inspired by Wordle. Every day there are **9 questions in 3 categories**, the same for everyone. You get one go: keep your streak alive, see how your friends did on the leaderboard, and share a spoiler-free emoji grid.

🌐 **Play it at [quizle.me](https://quizle.me)**

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/intro-dark.png">
  <img src="docs/screenshots/intro-light.png" alt="The start screen with the day's three categories" width="200">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/question-dark.png">
  <img src="docs/screenshots/question-light.png" alt="A question after a wrong answer: ✗ on the pick, ✓ on the right one" width="200">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/results-dark.png">
  <img src="docs/screenshots/results-light.png" alt="The results screen with the score per category" width="200">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/stats-dark.png">
  <img src="docs/screenshots/stats-light.png" alt="The statistics screen" width="200">
</picture>
</p>

It's a hobby project I've been working on for a long time now, purely out of enthusiasm. There are no ads, no email sign-ups and nothing to pay for, and I want to keep it that way.

## ✨ What it does

- **One quiz a day.** Three categories, three questions each, one category at a time and no going back. A new quiz starts at midnight Athens time (`Europe/Athens`) for everyone. If you close the page halfway, it picks up where you left off.
- **Streaks.** The 🔥 counter grows each day you finish and drops to 0 when you miss a whole day.
- **Sharing.** At the end you get your score per category and a Wordle-style emoji grid to share (Web Share API, or copy to clipboard).
- **Leaderboards.** Pick a name and a 4-digit PIN once, and from then on your score is saved by itself when you finish and you show up on the daily, weekly and past-week leaderboards. If the database can't be reached, it's saved on your next visit. The settings menu says who is playing and lets you switch player, change your PIN or sign out. The player list shows only people who played in the last 30 days; after a longer break, **Not on the list?** signs you in with your name and PIN. The quiz never depends on them: it keeps working when the database can't be reached.
- **Daily reminder.** A switch in the settings turns on a push notification at 20:00 (Greek time), sent only if you haven't played yet. On iPhone it needs Quizle on the Home Screen.
- **Statistics.** 📊 in the header opens your stats: games played, average score, how your scores are spread from 0 to 9, current and best streak, and your best and worst category. It counts the games on your device; if you're signed in, scores you saved on other devices count too (categories come from this device only, since the database keeps just each day's total).
- **Accessible.** You can play with the keyboard alone (Tab and Enter, or `1`–`4` / `A`–`D` to answer). Right and wrong answers show ✓/✗, not just colours; screen readers hear the questions, answers and screen changes; colours meet WCAG AA contrast in both themes; animations stop if your device asks for reduced motion. Lighthouse gives it 100 for accessibility.
- **Your look.** Light or dark mode, and six icon packs, picked from the settings menu: Fluent (the default), Arcade (pixel art), Crayon, Tiles, Mono and plain emoji.
- **Installable.** Add it to your phone's home screen like an app.
- **Special editions.** Now and then a themed day, like the [100-Day Edition](#-special-editions).

## 💸 Free, on purpose

Everything Quizle uses is free and needs no credit card: Vercel hosts it, Supabase's free plan keeps the scores, GitHub Actions makes the new questions every week, and both question sources need no account or API key. No paid APIs, and no AI-generated questions any more (the very first days were, before I moved to open trivia databases).

One of the question sources, The Trivia API, is free for **non-commercial use only**, so Quizle stays non-commercial: no ads, no paid features.

## 🛠️ How it's built

- **Frontend:** plain HTML, CSS and JavaScript (native ES modules). No framework, no bundler, no build step. `js/main.js` is where it starts.
- **Database:** Supabase, used from the browser with its publishable key. `supabase-js` is loaded from jsDelivr only when needed, pinned to an exact version and checked with Subresource Integrity.
- **Questions:** Node.js scripts that build each day's file from local question banks, run every week by a GitHub Action.
- **Hosting:** Vercel, with Vercel Web Analytics and Speed Insights.

### Where things are

| Path | What's in it |
|---|---|
| `index.html`, `css/style.css` | The page and its styles |
| `js/main.js` | Entry point: wiring, icon redraws, keyboard answers, version check |
| `js/nav.js` | Moving between screens through the browser's history, so the phone's back button works |
| `js/quiz.js` | Loads the day's questions, applies editions, runs the quiz |
| `js/state.js`, `js/storage.js`, `js/progress.js`, `js/streak.js` | Game state, what's kept in `localStorage`, progress and streaks |
| `js/supabase.js`, `js/leaderboard.js` | The database client and the leaderboards |
| `js/score.js`, `js/save-flow.js` | Saving a score, and signing in with a PIN, switching player, changing the PIN and signing out |
| `js/stats.js`, `js/stats-screen.js` | Statistics: the calculations and the screen |
| `js/editions.js`, `js/share.js`, `js/icons.js`, `js/dates.js`, `js/config.js` | Special editions, the share text, icon packs, dates in Athens time, settings |
| `js/next-quiz.js` | The countdown to the next quiz on the results screen |
| `js/settings.js` | The settings menu: theme, icon pack, daily reminder, and who is playing |
| `js/reminder.js`, `sw.js` | The daily reminder: this device's push subscription, and the service worker that shows the notification |
| `js/splash.js` | The logo that covers the page while the app opens |
| `js/render/`, `js/ui.js` | The screens, and small DOM helpers (focus, toasts, screen-reader announcements) |
| `questions/` | One file per day, `YYYY-MM-DD.json` |
| `bank/` | The local question banks |
| `scripts/` | The question pipeline (see [Questions](#-questions)) |
| `supabase/` | The tables, SQL migrations, data checks and their tests, and the Edge Function that sends the reminder |
| `tests/` | Unit tests and Playwright tests |
| `assets/` | App icons and the SVG icon packs |
| `docs/` | Which button style to use when (`DESIGN.md`), the improvement plan I worked through and what came after it (`PLAN.md`) and the README screenshots |

## 🚀 Running it locally

You need Node.js 22.12 or newer for the scripts and tests. The app itself is just static files.

```bash
git clone https://github.com/radowing/Quizle.git
cd Quizle
npm install          # dev tools only: ESLint, Playwright, axe-core, and supabase-js for the tests
npm run serve        # http://localhost:4173
```

Any static file server works too, as long as it's over HTTP (ES modules don't load from `file://`). Add `?reset=1` to the URL to wipe your local progress while testing.

### Tests
```bash
npm run lint         # ESLint
npm test             # unit tests: dates, streaks, scores, share text, editions, statistics, question store, the question collector
npm run test:e2e     # Playwright: a full day, editions, failure states, leaderboards and sign-in, statistics, accessibility checks on every screen, a keyboard-only game
npm run check        # all of the above
```
The first Playwright run may need `npx playwright install chromium`. The tests mock Supabase, so they need no network. `bash supabase/tests/run.sh` tests the SQL migrations on a local PostgreSQL. CI (`.github/workflows/ci.yml`) runs all of this, plus the question validator, on every push and pull request.

### Releasing a change
`version.json` holds the app version. Bump it when a change has to reach people who installed the app: on their next visit the page notices and reloads once. JavaScript, CSS and question files are served with `must-revalidate` (`vercel.json`), so there are no `?v=` query strings to update. (The fixed `?v=9` on the stylesheet only gets past an old copy that some phones cached for a year.)

## 🧠 Questions

### Where they come from
Two free sources, each kept as a local "bank" so that making a new day needs no network:

- **[Open Trivia Database](https://opentdb.com)** (CC BY-SA 4.0). `scripts/build-bank.js` downloads every multiple-choice question into `bank/opentdb.json`. OpenTDB allows one request every 5 seconds, so this takes about ten minutes.
- **[The Trivia API](https://the-trivia-api.com)** (CC BY-NC 4.0). `scripts/build-bank-tta.js` collects its English multiple-choice questions into `bank/the-trivia-api.json`. Without a key it only hands out random questions (50 at a time, 20 requests every 5 seconds), so the script goes through one category and difficulty at a time, asks how many there are, and keeps drawing until it has them all. It remembers the counts, so the weekly run only fetches what's new.

### How a day is made
`scripts/generate-questions.js` picks from both banks and writes `questions/YYYY-MM-DD.json`:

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

`answer` is the index of the right option, and `source` says which bank the question came from. A question only goes in if:
- **it's new:** it hasn't been used before (case, punctuation, accents and spacing don't count as differences);
- **it's not a near copy:** no used question shares 80% or more of its words (Jaccard similarity), whichever source it came from;
- **its answer isn't recent:** the same right answer hasn't been used in the last 60 days (small numbers like "3" are exempt; years still count).

Categories rotate for variety: yesterday's are avoided and the rest are weighted by how long ago they last came up. A category that runs dry is skipped, never filled with a repeat. `--repair-from DATE` fixes upcoming days that break a rule, without touching days already played.

### Categories
`scripts/lib/categories.js` maps the sources onto Quizle's categories: OpenTDB categories by id (Art & Culture, for example, is Art + Books + Musicals & Theatres + Mythology), and The Trivia API's by its categories and tags (`film_and_tv` with the `topic:film` tag goes to Movies, the rest to TV & Series, anything tagged `animal:` to Science, and so on). Easy and medium questions come first; a few categories also use hard ones. Mythology and Animals are retired as categories and feed Art & Culture and Science instead. Food & Drink comes from The Trivia API alone. Famous People has few questions left and will retire when they run out.

### Every Monday
A GitHub Action (`.github/workflows/generate-questions.yml`) runs every Monday at 06:00 UTC. It updates both banks, fixes upcoming days if needed, adds new days until the next 28 are ready, validates every file, commits, and writes a stock report to the job summary. It fails, so GitHub lets me know, if a source was down, anything didn't validate, fewer than 21 days are ready, or a category has less than 4 weeks of questions left (that's my cue to retire or merge it). With four weeks ready, a failed run or two never stops the game. It can also be started by hand from the Actions tab.

### By hand
```bash
node scripts/generate-questions.js                         # have the next 28 days ready
node scripts/generate-questions.js --days 7                # add 7 days
node scripts/generate-questions.js --repair-from tomorrow  # fix upcoming days only
node scripts/validate-questions.js                         # check every file
node scripts/inventory.js --all                            # what's left, per category
node scripts/build-bank.js                                 # rebuild the OpenTDB bank (needs opentdb.com)
node scripts/build-bank-tta.js                             # update The Trivia API bank (needs the-trivia-api.com)
```

## 🎉 Special editions

Editions live in `js/editions.js` as plain data: dates, a URL parameter to preview them any day, a body class for their CSS, and settings for the share text and results. Adding one means an entry there, CSS for its class in `css/style.css`, and any extra elements in `index.html`.

- **✦ 100-Day Edition** (July 4, 2026): 14 questions, one from each of the 14 categories Quizle had then, with a gold and amber look and a compact share grid. Preview it with `?edition100day=1` (add `&reset=1` to start over); nothing is saved in preview.
- **⚽ World Cup skin** (July 13–20, 2026): a new background, favicon, trophies, ⚽/🧤 in the share grid and a "Hat-tricks" line for perfect categories. Preview it with `?worldcup=1`.

## 🗄️ Supabase

Scores, players and streaks live in Supabase.

- **Tables** (`supabase/schema.sql`, plus what the migrations add): `users` (`id`, `username`, `username_normalized`, `pin_hash`, `created_at`, `streak`, `streak_last`, `pin_failures`, `pin_locked_until`) and `scores` (`id`, `user_id`, `score`, `played_at`).
- **PINs** are checked in the database by `check_pin()`, and changed by `change_pin()`. The public key can't read or change `pin_hash`, and 5 wrong PINs in a row lock that player's sign-in for 15 minutes. Through the public key, `users` shows only the public columns and accepts new players and streak updates; `scores` can be read and added to, never changed or deleted. Beyond that, players are trusted: scores are worked out in the browser.
- **Leaderboards** are computed in SQL (`daily_leaderboard`, `weekly_leaderboard`, `past_week_winners`, `active_users`), so the app gets ranked rows and never downloads the whole `scores` table. Today's and this week's are loaded as soon as the results show; a leaderboard that was loaded before appears at once and refreshes in the background.

### Migrations
They're plain SQL files in `supabase/migrations/`, run by hand, oldest first, and each one is safe to run twice:
1. Supabase dashboard → **SQL Editor** → **New query**.
2. Paste the whole file and press **Run**.
3. Then deploy the app version that needs it.

After `20261222000000_leaderboard_functions.sql`, run `supabase/checks/leaderboard_checks.sql` the same way: every row should say `ok = true`. After `20261223000000_protect_pins.sql`, both of these should answer `permission denied` (the public key is in `js/config.js`):
```bash
curl "https://<project>.supabase.co/rest/v1/users?select=pin_hash" -H "apikey: <publishable key>"
```
```bash
curl -X PATCH "https://<project>.supabase.co/rest/v1/users?username_normalized=eq.<name>" -H "apikey: <publishable key>" -H "Content-Type: application/json" -d '{"pin_hash":"x"}'
```

`bash supabase/tests/run.sh` builds the database from scratch on a local PostgreSQL (`schema.sql`, more than 1000 made-up scores, each migration run twice) and checks the results, privileges, PIN lock and restoring a backup included. It needs `node`, `psql` and the usual `PG*` variables; CI uses a `postgres:15` service.

### Backups
Supabase's free plan keeps no backups, so a GitHub Action (`.github/workflows/backup-database.yml`) saves the players, streaks and scores every Monday. The file is on the run's page (**Actions → Back Up Database →** a run **→ Artifacts**) for 90 days. It holds only what the publishable key can read anyway, so it needs no secret, and **never the PINs**. The devices with a daily reminder aren't in it either: people turn it on again.

To put a backup back:
```bash
node scripts/restore-database.js quizle-backup-2026-12-28.json 4821 > restore.sql
```
Paste `restore.sql` into the **SQL Editor** and press **Run**. It adds what's missing and changes nothing that's there. `4821` becomes the PIN of every player it brings back; people who are already signed in on their phone stay signed in.

In a brand new Supabase project, first run `supabase/schema.sql` and then every migration, oldest first. The new project's address and publishable key go in `js/config.js`, and its address in the migrations that schedule the reminder.

### Daily reminder
`push_subscriptions` holds the devices with the reminder on; the public key can't read it. A `pg_cron` job calls the `daily-reminder` Edge Function at 20:00, and `claim_due_reminders()` hands it the devices that haven't played yet, each one once a day. To set it up:
1. **Edge Functions → Secrets:** add `VAPID_PRIVATE_KEY`. `node scripts/generate-vapid-keys.js` makes a pair; the public half goes in `js/config.js`.
2. **Edge Functions → Deploy a new function → Via Editor:** name it `daily-reminder`, paste `supabase/functions/daily-reminder/index.ts` and turn off **Verify JWT** in its details. It needs no key: a call outside 20:00 sends nothing.
3. **SQL Editor:** run `supabase/migrations/20261228000000_daily_reminder.sql` and then `20261228010000_reminder_without_key.sql`, which schedules the job.

To try it on real devices at any time, open a one-hour test window in the SQL Editor, then call the function:
```sql
update public.push_subscriptions set test_until = now() + interval '1 hour';
```
```bash
curl -X POST "https://<project>.supabase.co/functions/v1/daily-reminder"
```

## 🙏 Credits

- Questions from the [Open Trivia Database](https://opentdb.com) and [The Trivia API](https://the-trivia-api.com). Thank you both for keeping them free.
- Most icons are based on [Phosphor Icons](https://phosphoricons.com).
- I built Quizle with AI coding assistants: first Antigravity (with Claude and Gemini), and later Claude Code.

## 🤝 Contributing

Quizle is my learning and practice sandbox, but forks and pull requests are welcome: new game modes, a tighter game loop, a nicer UI. Please keep it free and non-commercial.

## 📄 License

The code is [MIT](LICENSE). The questions keep their sources' licences (CC BY-SA 4.0 and CC BY-NC 4.0), and the icons based on Phosphor keep its MIT notice; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
