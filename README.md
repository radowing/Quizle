# Quizle

🎮 **Quizle** is a daily, minimalist trivia quiz game inspired by Wordle. 

Players are given **9 questions** spread across **3 different categories** each day. You have one chance per day to test your knowledge, keep up your streak, and share your results with friends using a spoiler-free emoji grid.

🌐 **Live at [quizle.me](https://quizle.me)**

<img src="assets/apple-touch-icon-180.png" alt="Quizle logo" width="120" height="120">

## ✨ Key Features

- **Daily Challenges:** A fresh set of 9 trivia questions (3 categories) available every day, anchored to `Europe/Athens` time so all players stay in sync.
- **Progress Persistence:** Answers and streaks are saved in your browser's `localStorage`, so you can leave the page and come back without losing your progress. For signed-in players, scores and streaks are also stored in Supabase.
- **Leaderboards:** Sign in with a username and 4-digit PIN to save your score and see daily, weekly and past-week leaderboards. The quiz stays playable when Supabase or its library can't be reached.
- **Emoji Sharing:** Built-in sharing feature generates a Wordle-style spoiler-free emoji grid, utilizing Native Web Share API with a clipboard fallback.
- **Themes & Icon Packs:** Choose from sleek light and dark modes, and cycle through five icon packs: four SVG sets (`2-tone`, `2-tone-color`, `filled`, `sketch`) and native `emoji`.
- **Question Generation:** A custom Node.js script (`scripts/generate-opentdb.js`) fetches trivia from the **Open Trivia Database** (free, no API key required), shuffles answer options, deduplicates against all existing days, and writes daily JSON files under `questions/YYYY-MM-DD.json`.
- **Automated Workflows:** A scheduled GitHub Action runs every Monday to generate 7 new daily files under `questions/`. Can also be triggered manually from any branch via `workflow_dispatch`.
- **Vercel Analytics:** Built-in integration for simple, privacy-friendly site analytics.

## 🎉 Special Editions

Quizle supports custom theme-decorated editions for milestone celebrations and special events.

### ✦ 100-Day Celebration Edition
To celebrate the milestone of 100 days of daily trivia, a special edition ran on **July 4, 2026**:
- **Expanded Gameplay:** Answer **14 questions** across **14 distinct categories** (all categories in the system) with exactly **1 question per category**.
- **Celebratory Skin:** A warm, elegant gold and amber color scheme, custom header badge, and intro banner.
- **Compact Sharing:** Displays final scores with an ultra-compact emoji sharing grid (3 categories per row).
- **Preview Parameter:** During local testing, you can preview this layout on any date by appending `?edition100day=1` (add `&reset=1` to clear previous test progress). Scores and streaks are not saved in preview mode.

### ⚽ World Cup Skin
A visual skin (background, favicon, share emoji and result icons) that ran from **July 13 to July 20, 2026**. Preview it with `?worldcup=1`.

## 🛠️ Tech Stack

- **Frontend:** Vanilla HTML5, CSS3, JavaScript (ES6+), mobile-first design.
- **Database:** Supabase (free tier). `supabase-js` is loaded on demand from jsDelivr, pinned to an exact version with Subresource Integrity.
- **Backend/CI:** Node.js, GitHub Actions (for automated content pipelines).
- **Question Source:** [Open Trivia Database](https://opentdb.com) (free, CC BY-SA 4.0).
- **Hosting:** Vercel.

## 🚀 Running Locally

To test the application or run it locally on your computer:

1. Clone the repository:
   ```bash
   git clone https://github.com/radowing/Quizle.git
   cd Quizle
   ```

2. Serve the directory with any local development server. Using `npx` and `serve`:
   ```bash
   npx serve .
   ```

3. Open the `localhost` URL provided in your terminal in a web browser.

### Resetting Progress
To clear your local progress and reset the daily quiz during testing, simply append `?reset=1` to the URL:
```
http://localhost:3000/?reset=1
```

## 🧠 Generating Questions

Questions are persisted as daily files under `questions/YYYY-MM-DD.json` and sourced from the [Open Trivia Database](https://opentdb.com).

### Automatic (GitHub Action)
The workflow in `.github/workflows/generate-questions.yml` runs every **Monday at 06:00 UTC**. Each run:
1. repairs repeated questions in upcoming days (from tomorrow, `Europe/Athens`),
2. appends 7 new daily files under `questions/`,
3. validates every file with `scripts/validate-questions.js` and commits only if validation passes,
4. fails the run (so GitHub sends a notification) if the generator could not finish, e.g. when too few categories have unused questions left.

It can also be triggered manually from the **Actions** tab via `workflow_dispatch`, with the number of days and the repair start date as inputs.

### Manual (local)
No API key needed. Node.js 18+ required.
```bash
node scripts/generate-opentdb.js                         # appends 7 days (default)
node scripts/generate-opentdb.js --days 14               # appends 14 days
node scripts/generate-opentdb.js --repair-from tomorrow  # fixes repeats in upcoming days only
node scripts/validate-questions.js                       # structure + repeat checks
```
How repeats are prevented:
- Every question already in `questions/*.json` counts as used. Questions are compared after normalization (case, punctuation, accents and spacing are ignored).
- A single OpenTDB session token is kept for the whole run and never reset. When OpenTDB says a category has nothing left for the token, that category is skipped for the rest of the run and another one is picked. A repeated question is never used as a fallback.
- Categories from the previous day are avoided; the rest are weighted by how long ago they were last used.
- `--repair-from` only rewrites files on or after the given date. It replaces repeated questions from the same category when possible, otherwise swaps the whole category. Past days (already played) are never changed.

### Legacy: Gemini AI generator
The original AI-powered script (`scripts/generate-gemini.legacy.js`) is kept for reference (note: it targets the legacy single-file format):
```bash
export GEMINI_API_KEY="your_api_key_here"
node scripts/generate-gemini.legacy.js --days 7
```

## 🤖 About this Project

This project was built from top to bottom with **Antigravity**, an agentic coding assistant, primarily using the **Claude** and **Gemini** models to design, develop, and iterate on its codebase.

## 🤝 Contributing

This project is a daily learning and practice sandbox, but forks and PRs are welcome if you want to add new game modes, tighten the core loop, or refine the UI!

### License
MIT
