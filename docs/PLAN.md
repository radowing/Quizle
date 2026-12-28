# Quizle — Notes for future work

The improvement plan (phases 1–17) was completed on 2026-12-28; its details are in the git history. This file keeps only what the code and the README don't say.

## Conventions

- **Language:** everything committed to git is in English. Talk to the owner in Greek.
- **Free only:** completely free, no credit card. No paid APIs, no LLM-generated questions, no services that ask for a card on a free plan.
- **Keep it minimal.** Show the owner a picture before changing how something looks.
- **Out of scope (owner's decision):** server-side answer checking, hiding answers, preventing replays, sessions or stronger PINs (players are trusted), an answer review screen, quality or datedness of OpenTDB questions, a preview image for links (`og:image`), an archive of past quizzes, full statistics per category, a "System" theme, fewer icon packs, ordering questions by difficulty, a longer pause after an answer, changes to the question screen's layout, playing offline, a colour per category, a new typeface, the logo's Q in the name.
- **The 100-Day Edition is legacy:** leave it as it is, and don't check or adapt it when something else changes.
- **Network:** cloud containers can't reach `opentdb.com`. Run anything that calls a question source through the GitHub Action (`workflow_dispatch` on the branch).
- **Caching:** never give a long cache to a file that changes under the same name (`vercel.json`).
- **Supabase:** Claude has no dashboard access. Write migrations under `supabase/migrations/`; the owner runs them.

## Coming up

- **Famous People** (`lastRun` in `scripts/lib/categories.js`) gets no questions from other categories and runs out around April 2027. **Then retire it.** TV & Series follows around September 2027 and Technology in October 2027.
- A new category first shows up about a month after it's added, because 28 days are always ready.

## Good to know

- **Text size:** nothing under 12px. A larger size must not wrap text that fits today: compare 320, 360 and 390px, with the longest names ("General Knowledge", "Famous People", "Art & Culture") and real answers.
- **Results:** they must fit without scrolling at 390×664 and 360×640 (tested; 6px are left). `SCORE_SHAPE` in `js/config.js` switches the Q to a ring of green and red pieces.
- **Screens:** open one with `openView()` and leave it with `goBack()` or `goToHome()`; `showScreen()` alone leaves the phone's back button behind. A new screen needs a view in `initNav()` in `js/main.js`, and a check in `accessibility.spec.js`.
- **Icons:** a new UI icon needs a symbol in all five SVG packs (`assets/packs/`) plus `EMOJI_MAP`.
- **Scores:** a saved score never moves to another player. Whoever borrows the phone switches before the end.
- **Backup:** a new column players would miss goes in `TABLES` in `scripts/lib/backup.js`.
- **Reminder:** Android can show it some minutes late when the phone is idle. `Urgency: high` in the `daily-reminder` function is the next thing to try if that bothers anyone.
