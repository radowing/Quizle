// Loading the day's quiz and playing it.

import { $, showScreen, isScreenActive, showToast } from './ui.js';
import { QUESTIONS_DIR, AUTO_ADVANCE_MS } from './config.js';
import { state, countAnswered, buildAnswersFromScore } from './state.js';
import { getTodayKey } from './dates.js';
import { resolveEditions } from './editions.js';
import { fetchScoreForDay } from './supabase.js';
import * as storage from './storage.js';
import { saveProgress, loadProgress, hasPlayedToday } from './progress.js';
import { renderHeader } from './render/header.js';
import { renderIntroScreen } from './render/intro.js';
import { renderCategoryTabs, renderCategoryBanner, renderProgress, renderQuestion, revealAnswer } from './render/game.js';
import { renderResults } from './render/results.js';
import { preloadLeaderboards, refreshLeaderboard } from './leaderboard.js';
import { autoSave, savePastScores } from './score.js';
import { isNewDay, openNewDay } from './next-quiz.js';
import { openView, goToHome } from './nav.js';

let saveNotice   = null; // how the automatic save went, until the results show it
let advanceTimer = null; // shows the next question, or the results, after an answer

function showLoadingState(failed) {
  $('loadingSpinner').classList.toggle('hidden', failed);
  $('loadingRetryBtn').classList.toggle('hidden', !failed);
  $('loadingText').textContent = failed
    ? "Couldn't load today's quiz. Check your connection and try again."
    : 'Loading today\'s quiz…';
}

/** Applies the active editions' page changes: body classes, badges, favicon. */
function applyEditions(edition) {
  for (const e of edition.active) {
    document.body.classList.add(e.bodyClass);
    for (const id of e.showIds || []) $(id)?.classList.remove('hidden');
  }

  const { favicon, leaderboardIcon } = edition.settings;
  if (favicon) {
    document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')
      .forEach(el => { el.href = favicon; });
    // Point the PWA manifest icons at it too, so installed-app icons refresh
    const manifestLink = document.querySelector('link[rel="manifest"]');
    if (manifestLink) {
      fetch(manifestLink.href)
        .then(r => r.json())
        .then(manifest => {
          manifest.icons = manifest.icons.map(ic => ({ ...ic, src: favicon }));
          const blob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
          manifestLink.href = URL.createObjectURL(blob);
        })
        .catch(() => {}); // non-critical
    }
  }
  if (leaderboardIcon) {
    const lbBtn = $('leaderboardBtn');
    if (lbBtn) lbBtn.textContent = leaderboardIcon;
  }
}

/** Loads the day's questions and opens the right screen. Safe to call again after a failure. */
export async function loadQuiz() {
  showLoadingState(false);
  state.todayKey = getTodayKey();
  state.loadedOn = state.todayKey;
  state.edition  = resolveEditions(state.todayKey, window.location.search);
  renderHeader();
  const savedUser = storage.getSavedUser();

  let data;
  const dateKey = state.edition.questionsDate ?? state.todayKey;
  try {
    const res = await fetch(`${QUESTIONS_DIR}/${dateKey}.json?t=${Date.now()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch {
    showLoadingState(true);
    showScreen('loading');
    return;
  }

  state.todayData = data; // { date, categories: [...] }
  // An edition with its own questions keeps its progress under that date
  if (state.edition.questionsDate) state.todayKey = state.edition.questionsDate;
  applyEditions(state.edition);

  state.totalCats  = data.categories.length;
  state.qPerCat    = data.categories[0].questions.length;
  state.totalQ     = state.totalCats * state.qPerCat;
  state.answers    = Array.from({ length: state.totalCats }, () => []);
  state.catIndex   = 0;
  state.qIndex     = 0;
  state.isFinished = false;

  storage.forgetOthersDay(state.todayKey);
  savePastScores(); // non-blocking

  // Already played on this device today — jump straight to results
  if (hasPlayedToday()) {
    loadProgress();
    showResults();
    return;
  }

  // Signed in but not finished here: maybe the score was saved on another
  // device. Then skip the quiz and show those results.
  if (savedUser) {
    try {
      const existingScore = await fetchScoreForDay(savedUser.id, state.todayKey);
      if (existingScore) {
        storage.markFinished(state.todayKey);
        storage.markSaved(state.todayKey);
        storage.markCrossDevice(state.todayKey, String(savedUser.id));
        state.answers = buildAnswersFromScore(existingScore.score, state.totalCats, state.qPerCat);
        // Persist so later loads skip this network check
        storage.storeAnswers(state.todayKey, state.answers);
        state.isFinished = true;
        showResults();
        return;
      }
    } catch (e) {
      console.warn('Multi-device score check failed, continuing normally:', e);
    }
  }

  // Resume where a refreshed page left off
  loadProgress();
  if (countAnswered(state.answers) >= state.totalQ) {
    // Closed right after the last answer, before v21 saved that as finished
    finishQuiz();
    showResults();
    return;
  }
  if (state.answers.some(arr => arr.length > 0)) {
    for (let ci = 0; ci < state.totalCats; ci++) {
      if ((state.answers[ci] || []).length < state.qPerCat) {
        state.catIndex = ci;
        state.qIndex   = state.answers[ci]?.length || 0;
        break;
      }
    }
  }

  renderIntroScreen();
  showScreen('intro');
}

/** Saves the score of a signed-in player and keeps the screen in step. */
export async function saveAutomatically(options) {
  const outcome = await autoSave(options);
  if (!outcome) return;
  saveNotice = outcome;
  if (isScreenActive('results')) renderResults();
  if (isScreenActive('leaderboard') && outcome.ok) refreshLeaderboard();
  showSaveNotice();
}

/** On the results only: during the last answer it would hide how that one went. */
function showSaveNotice() {
  if (!saveNotice || !isScreenActive('results')) return;
  showToast(saveNotice.message, !saveNotice.ok);
  saveNotice = null;
}

function showResults() {
  renderResults();
  showScreen('results');
  showSaveNotice();
  saveAutomatically(); // if it hasn't been saved yet
  preloadLeaderboards(); // so the leaderboard opens without a wait
}

/** The home view: the results, or the intro before that. */
export function showHome() {
  if (!state.todayData) { // still loading, or the questions failed to load
    showScreen('loading');
  } else if (hasPlayedToday()) {
    showResults();
  } else {
    renderIntroScreen();
    showScreen('intro');
  }
}

/** The Start button: today's quiz, even if the page was opened on an earlier day. */
export function startQuiz() {
  if (isNewDay() && navigator.onLine) openNewDay();
  else openView('game');
}

/** The game view: the next open question. After the last one there is only home. */
export function showGame() {
  clearTimeout(advanceTimer);
  if (!state.todayData || hasPlayedToday()) {
    goToHome();
    return;
  }
  showScreen('game');
  renderCategoryTabs();
  renderCategoryBanner();
  renderProgress();
  renderQuestion(onAnswer);
}

function finishQuiz() {
  state.isFinished = true;
  saveProgress();
  saveAutomatically();
}

function onAnswer(selectedIdx, correctIdx, clickedBtn) {
  const isCorrect = revealAnswer(selectedIdx, correctIdx, clickedBtn);
  if (!state.answers[state.catIndex]) state.answers[state.catIndex] = [];
  state.answers[state.catIndex].push(isCorrect);

  renderCategoryTabs();
  renderProgress();

  // The game moves on at once, so nothing is lost or asked twice if the player
  // leaves now. Only the screen waits, so they can see the result.
  if (nextQuestion()) saveProgress();
  else finishQuiz();
  advanceTimer = setTimeout(() => {
    if (isScreenActive('game')) showGame();
  }, AUTO_ADVANCE_MS);
}

/** Moves the state to the next question. Returns false after the last one. */
function nextQuestion() {
  if (state.qIndex < state.qPerCat - 1) {
    state.qIndex++;
  } else if (state.catIndex < state.totalCats - 1) {
    state.catIndex++;
    state.qIndex = 0;
  } else {
    return false;
  }
  return true;
}
