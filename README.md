# Quizle

🎮 **Quizle** is a daily, minimalist trivia quiz game inspired by Wordle. 

Players are given **9 questions** spread across **3 different categories** each day. You have one chance per day to test your knowledge, keep up your streak, and share your results with friends using a spoiler-free emoji grid.

🌐 **Live at [quizle.me](https://quizle.me)**

![Logo](https://raw.githubusercontent.com/radowing/Quizle/refs/heads/main/favicon.png?token=GHSAT0AAAAAADYNEBPADF664Z7JDEVWOLWE2OUDBMA)

## ✨ Key Features

- **Daily Challenges:** A fresh set of 9 trivia questions (3 categories) available every day, tied contextually to your local time.
- **Progress Persistence:** Answers and streaks are securely saved to your browser's `localStorage`. You can leave the page and come back without losing your progress.
- **Emoji Sharing:** Built-in sharing feature generates a Wordle-style spoiler-free emoji grid, utilizing Native Web Share API with a clipboard fallback.
- **Themes:** Sleek light and dark modes that remember your preferences.
- **AI-Powered Question Generation:** A custom Node.js script (`generate.js`) leverages the **Google Gemini API** to procedurally create diverse puzzle categories and trivia questions.
- **Automated Workflows:** A scheduled GitHub Action runs weekly to append a new batch of AI-generated questions to the dataset.
- **Vercel Analytics:** Built-in integration for simple, privacy-friendly site analytics.

## 🛠️ Tech Stack

- **Frontend:** Vanilla HTML5, CSS3, JavaScript (ES6+), mobile-first design.
- **Backend/CI:** Node.js, GitHub Actions (for automated content pipelines).
- **AI Integration:** Google Gemini API.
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

Questions are dynamically persisted in `questions.json`.
To manually generate a new batch of questions using the Gemini AI script:

1. Obtain a **Google Gemini API Key**.
2. Set it as an environment variable in your terminal:
   ```bash
   export GEMINI_API_KEY="your_api_key_here"
   ```
3. Run the generation script (Node.js 18+ required):
   ```bash
   node generate.js --days 7
   ```
   *This will securely fetch, format, and push newly generated topics and questions to the local `questions.json` file in a deterministic manner.*

## 🤖 About this Project

This project was built from top to bottom with **Antigravity**, an agentic coding assistant, primarily using the **Claude** and **Gemini** models to design, develop, and iterate on its codebase.

## 🤝 Contributing

This project is a daily learning and practice sandbox, but forks and PRs are welcome if you want to add new game modes, tighten the core loop, or refine the UI!

### License
MIT
