# Quizle

🎮 **Quizle** is a daily, minimalist trivia quiz game inspired by Wordle. 

Players are given **9 questions** spread across **3 different categories** each day. You have one chance per day to test your knowledge, keep up your streak, and share your results with friends using a spoiler-free emoji grid.

🌐 **Live at [quizle.me](https://quizle.me)**

![Logo](https://raw.githubusercontent.com/radowing/Quizle/refs/heads/main/favicon.png?token=GHSAT0AAAAAADYNEBPADF664Z7JDEVWOLWE2OUDBMA)

## ✨ Key Features

- **Daily Challenges:** A fresh set of 9 trivia questions (3 categories) available every day, tied contextually to your local time.
- **Progress Persistence:** Answers and streaks are securely saved to your browser's `localStorage`. You can leave the page and come back without losing your progress.
- **Emoji Sharing:** Built-in sharing feature generates a Wordle-style spoiler-free emoji grid, utilizing Native Web Share API with a clipboard fallback.
- **Themes & Icon Packs:** Choose from sleek light and dark modes, and cycle through 5 distinct scalable icon packs (`2-tone`, `2-tone-color`, `filled`, `sketch`, `emoji`).
- **Question Generation:** A custom Node.js script (`generate-opentdb.js`) fetches trivia from the **Open Trivia Database** (free, no API key required), shuffles answer options, and appends them to the dataset in the correct format.
- **Automated Workflows:** A scheduled GitHub Action runs every Monday to append a fresh week of questions. Can also be triggered manually from any branch via `workflow_dispatch`.
- **Vercel Analytics:** Built-in integration for simple, privacy-friendly site analytics.

## 🎉 Special Editions

Quizle supports custom theme-decorated editions for milestone celebrations and special events.

### ✦ 100-Day Celebration Edition
To celebrate the milestone of 100 days of daily trivia, a special edition is active on **July 4, 2026**:
- **Expanded Gameplay:** Answer **14 questions** across **14 distinct categories** (all categories in the system) with exactly **1 question per category**.
- **Celebratory Skin:** A warm, elegant gold and amber color scheme, custom header badge, and intro banner.
- **Compact Sharing:** Displays final scores with an ultra-compact emoji sharing grid (3 categories per row).
- **Preview Parameter:** During local testing, you can preview this layout on any date by appending `?edition100day=1` (add `&reset=1` to clear previous test progress).

## 🛠️ Tech Stack

- **Frontend:** Vanilla HTML5, CSS3, JavaScript (ES6+), mobile-first design.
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
The workflow in `.github/workflows/generate-questions.yml` runs every **Monday at 06:00 UTC** and generates 7 new daily files under `questions/`. It can also be triggered manually from the **Actions** tab on any branch via `workflow_dispatch`.

### Manual (local)
No API key needed. Node.js 18+ required.
```bash
node scripts/generate-opentdb.js           # generates 7 days (default)
node scripts/generate-opentdb.js --days 14 # generates 14 days
```
The script fetches a session token from OpenTDB to prevent duplicate questions within the same run, requests only multiple-choice questions, and stores everything in the same format as the existing dataset.

### Legacy: Gemini AI generator
The original AI-powered script (`generate.js`) is kept intact and can still be used if you prefer AI-generated questions:
```bash
export GEMINI_API_KEY="your_api_key_here"
node generate.js --days 7
```

## 🤖 About this Project

This project was built from top to bottom with **Antigravity**, an agentic coding assistant, primarily using the **Claude** and **Gemini** models to design, develop, and iterate on its codebase.

## 🤝 Contributing

This project is a daily learning and practice sandbox, but forks and PRs are welcome if you want to add new game modes, tighten the core loop, or refine the UI!

### License
MIT
