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
- **Out of scope (owner's decision):** server-side answer checking, hiding answers, preventing replays (players are trusted), an answer review screen, quality or datedness of OpenTDB questions. Since 2026-12-28 also: a preview image for links (`og:image`; it bloats the chat), an archive of past quizzes, full statistics per category, a "System" theme, fewer icon packs, ordering questions by difficulty, a longer pause after an answer, and changes to the question screen's layout.
- **Keep it minimal.** Show the owner a picture before changing how something looks.
- **Network:** cloud containers can't reach `opentdb.com` (`the-trivia-api.com` is allowed in the Quizle environment). Run anything that calls a question source through the GitHub Action (`workflow_dispatch` on the phase's branch).
- **Caching:** never give a long cache to a file that changes under the same name (`vercel.json`). Phones that got `style.css` with a one-year cache in autumn 2026 kept showing it in December.
- **Supabase:** Claude has no dashboard access. Write migrations under `supabase/migrations/`; the owner runs them.

## Summary

Phases 1–9 and the README refresh are done (short notes below). Phases 10–18 come from a full review on 2026-12-28.

| # | Phase | Branch | Model | Status |
|---|---|---|---|---|
| 10 | Streak, progress and midnight bugs | `fix/streaks-and-lost-answers` | Opus 5.6 | Ready |
| 11 | Four weeks of questions, Food & Drink | `feat/question-stock` | Opus 5.6 | Waiting: categories |
| 12 | Database backup | `chore/database-backup` | Opus 5.6 | Waiting: what to back up |
| 13 | Save with one tap | `feat/one-tap-save` | Opus 5.6 | Waiting: design |
| 14 | Phone back button | `feat/back-button` | Opus 5.6 | Ready |
| 15 | World Cup skin out, Inter self-hosted | `chore/lighter-page` | Sonnet 5.6 | Ready |
| 16 | The Q on the results and in the name | `feat/results-q` | Sonnet 5.6 | Waiting: design |
| 17 | Readable small text, category colours | `style/readable-text-and-colours` | Sonnet 5.6 | Waiting: design |
| 18 | Play offline | `feat/offline-play` | Opus 5.6 | Waiting: yes or no |

"Waiting" means the owner still has to choose. Ask before starting, then write the answer into the phase.

---

## Phase 10 — Streak, progress and midnight bugs

All reproduced in a browser on 2026-12-28. Add a test that fails first for each.

1. **Registering resets the streak.** Local streak 10 → 1, because the new `users` row has no `streak_last` (`nextStreak()` in `js/streak.js`). A new account should start from the device's streak, but only one earned without a signed-in player: someone who registers on another player's phone must not inherit it. Remember whose streak the local one is.
2. **A stale database streak wins.** If Supabase can't be reached when the quiz ends, the next `fetchUserStreak()` (`js/progress.js`) overwrites the newer local streak and the header shows 0. When the local one is newer and belongs to the same player, keep it and write it to the database.
3. **Closing within 1.5 s of the last answer restarts the quiz** at question 1 with "9 / 9", then "10 / 9". `isFinished` is saved only when the auto-advance timer fires (`onNext()` in `js/quiz.js`). Save it with the last answer, and treat stored progress with every answer in it as finished.
4. **Answer, logo, Start within 1.5 s** answers the same question twice and skips the next one. Move to the next question in the state right away, let the timer only redraw, and don't redraw or change screen if the player has left the game.
5. **A page left open past midnight plays yesterday's quiz.** Only the results notice the new day. When the page becomes visible or Start is pressed on a new day, load the new quiz, unless a game is under way. This also covers the reminder, whose tap only focuses an open page (`notificationclick` in `sw.js`).
6. **"Switch player" and then Back signs the player out** (`saveSwitchBtn` in `js/save-flow.js`). Keep the old player until the new one has signed in.
7. **The browser and status bar are black in the light theme.** `theme-color` is fixed at `#111110`. Set it from the theme, in the inline script that runs before the first paint too, and on every change. The manifest can't follow the setting: give it the light colours, as light is the default.

## Phase 11 — Four weeks of questions, Food & Drink

- Keep **28 days** ready instead of adding 7: a run after a missed week catches up by itself. Generator option (for example `--ready 28`), workflow, inventory threshold (warn under 21), README.
- **Food & Drink 🍕:** `food_and_drink` in `TTA_RULES` has 584 questions, 360 of them easy or medium. Needs an icon in all five packs and in `EMOJI_MAP`. Do it before the first 28-day fill, or it first shows up a month later.
- **Famous People** has 58 questions left. Feed it The Trivia API's questions tagged with world leaders, US presidents, monarchs, explorers, inventors and scientists (about 295, mostly from History, which can spare them), or retire it.
- Simulated on 2026-12-28 with today's banks and Food & Drink added, the categories run out in this order: Famous People April 2027, TV & Series September 2027, Technology October 2027, Food & Drink April 2028, Movies July 2028, the rest September–October 2028.

**To decide:** add Food & Drink? Feed or retire Famous People?

## Phase 12 — Database backup

- The definitions of `users` and `scores` exist only in the dashboard. Give the owner a query to run there and commit the result as a baseline schema (`supabase/schema.sql`), used by `supabase/tests/run.sh` instead of its stand-in if it fits.
- A weekly GitHub Action saves players, streaks and scores as a workflow artifact (90 days), and a script puts them back. The repository is public, so whatever is saved there is public too.

**To decide:** (A, recommended) back up only what the publishable key can already read: no secrets to set up, but after a disaster every player chooses a new PIN. (B) a full `pg_dump`, which needs the database password as a GitHub secret and must be encrypted, because a `pin_hash` is as good as the PIN.

## Phase 13 — Save with one tap

**To decide:**
- **A (recommended):** the results button says "Save as Nikos", with a text link "Not Nikos? Switch player" under it. One tap saves and opens the leaderboard. Afterwards the button says "View Leaderboard". Without a signed-in player it stays "Save to Leaderboard".
- **B:** the start screen says "Playing as Nikos · Switch" and the score is saved by itself at the end. Nothing can be undone: the publishable key can't change or delete scores.
- **C:** an account section in the settings (switch, change PIN, sign out). Changing a PIN needs a new database function.

Finishing a quiz already extends the signed-in player's streak in the database, before anyone taps Save. If the player is switched on the results, the streak must go to the new player only.

## Phase 14 — Phone back button

Use the History API, so that back goes to the previous screen (past week → past weeks → leaderboard → results) instead of leaving the page, and closes the settings menu if it's open. The buttons on the page go through the same path. Back during a game goes to the start screen and keeps the progress. Test it in the installed app on Android too.

## Phase 15 — World Cup skin out, Inter self-hosted

- Remove the World Cup edition: `js/editions.js`, its CSS, `assets/favicon-worldcup.png`, the favicon and manifest swap in `applyEditions()`, and the settings only it used (`leaderboardIcon`, `hatTricks`, `favicon`, `dotMarks`), with their tests and README lines. The 100-Day Edition stays as the template.
- Serve Inter from `assets/fonts/` (variable `woff2`; Latin, Latin Extended and Greek, for player names) with its OFL licence in `THIRD_PARTY_NOTICES.md`. Compare screenshots before and after: nothing may look different. Drop the Google Fonts links.

## Phase 16 — The Q on the results and in the name

- **Results:** the abstract ◆ ◈ ◇ ○ goes, and no message takes its place.
  - **A (recommended):** a big Q made of one piece per question; as many pieces are filled as there were right answers, with the score in the middle. Works with a score saved on another device and with 14 questions.
  - **B:** a ring with right and wrong in the order they were answered.
  - **C:** a medal for the score.
- **Name:** the logo's Q as the first letter of "Quizle" in the header and on the start screen, (A, recommended) in Inter, or (B) with Outfit for the titles, or not at all.

## Phase 17 — Readable small text, category colours

- **Small text:** nothing under 12px; tab names, "Question 1 of 3" and the statistics labels grow by 1–2px. Progress dots 8px, with a grey for the ones to come that shows on the active tab in both themes. A wrong answer stays a ring, so it doesn't differ by colour alone.
- **Category colours:** one per category on the start screen's pills, the active tab, the banner and the progress bar. Buttons, and right or wrong, keep theirs. Text at least 4.5:1 on its own tint in both themes.

**To decide:** category colours, yes or no? The small text goes ahead either way.

## Phase 18 — Play offline

The service worker keeps the app's files and the day's questions: **network first**, the kept copy only when there is no connection, so nobody is stuck on an old version again (see Caching). The score is saved when the connection is back. Skips the leaderboards and the share text. Needs phase 10.

**To decide:** worth it?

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
