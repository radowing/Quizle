/* =========================================================
   QUIZLE – js/main.js
   Entry point: wires the page together and starts the quiz.
   ========================================================= */

import { $, isScreenActive } from './ui.js';
import { state } from './state.js';
import * as storage from './storage.js';
import { initIconPack } from './icons.js';
import { initSettings, closeSettings } from './settings.js';
import { initNav, openView, goBack, goToHome } from './nav.js';
import { syncStreak } from './progress.js';
import { syncReminder } from './reminder.js';
import { buildShareText, shareResults } from './share.js';
import { formatDateLabel } from './dates.js';
import { loadQuiz, showHome, showGame, startQuiz, saveAutomatically } from './quiz.js';
import { injectUIIcons } from './render/icons.js';
import { renderIntroScreen } from './render/intro.js';
import { renderCategoryTabs, renderCategoryBanner, pickOption } from './render/game.js';
import { renderResults } from './render/results.js';
import {
  openLeaderboard, showLeaderboard, switchLbTab, showPastWeeks, showPastWeek, refreshLeaderboard,
} from './leaderboard.js';
import {
  initSaveFlow, showAccount, refreshSaveDoneIcon, openSaveFlow, openSwitchPlayer, openChangePin, signOut,
} from './save-flow.js';
import { scoreAction } from './score.js';
import { initNextQuiz } from './next-quiz.js';
import { limitSplash, hideSplash } from './splash.js';
import { showStats, refreshStats } from './stats-screen.js';

// ── Icon pack change ─────────────────────────────────────
// Redraws every icon on show, without a reload.
function redrawIcons() {
  injectUIIcons();
  if (isScreenActive('intro')) renderIntroScreen();
  if (isScreenActive('game')) {
    renderCategoryTabs();
    renderCategoryBanner();
  }
  if (isScreenActive('results')) renderResults();
  if (isScreenActive('leaderboard')) refreshLeaderboard();
  refreshStats();
  refreshSaveDoneIcon();
}

// ── App version ──────────────────────────────────────────
// version.json is the single source of the app version. When it changes the
// page reloads once, to get past stubborn PWA caches. Returns true if reloading.
async function reloadIfNewVersion() {
  try {
    const res = await fetch(`version.json?t=${Date.now()}`);
    if (!res.ok) return false;
    const { version } = await res.json();
    if (!version) return false;
    const cached = storage.loadVersion();
    storage.storeVersion(version);
    if (cached && cached !== version) {
      console.log('New version detected. Force reloading…');
      window.location.reload();
      return true;
    }
  } catch {
    // Offline: carry on
  }
  return false;
}

function shareText() {
  return buildShareText({
    categories:  state.todayData.categories,
    answers:     state.answers,
    dateLabel:   formatDateLabel(state.todayKey),
    totalQ:      state.totalQ,
    qPerCat:     state.qPerCat,
    crossDevice: storage.isCrossDevice(state.todayKey),
    settings:    state.edition.settings,
  });
}

// ── Keyboard answers ─────────────────────────────────────
// 1–4 or A–D pick an option on the game screen.
const ANSWER_KEYS = { 1: 0, 2: 1, 3: 2, 4: 3, a: 0, b: 1, c: 2, d: 3 };

function onKeydown(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (!isScreenActive('game') || e.target.closest?.('input, textarea')) return;
  const index = ANSWER_KEYS[e.key.toLowerCase()];
  if (index !== undefined && pickOption(index)) e.preventDefault();
}

// ── The results' second button ───────────────────────────
function onScoreButton() {
  if (scoreAction() === 'view') openLeaderboard();
  else if (storage.getSavedUser() && !state.edition.preview) saveAgain();
  else openSaveFlow();
}

/** Someone else plays now: the day as it is for them. */
async function onPlayerChange() {
  await loadQuiz();
  goToHome();
}

/** The automatic save failed and they tapped the button. */
async function saveAgain() {
  const btn = $('btnSaveScore');
  btn.disabled = true;
  await saveAutomatically({ retry: true });
  btn.disabled = false;
}

function bindEvents() {
  document.addEventListener('keydown', onKeydown);
  document.querySelector('.logo-text').addEventListener('click', goToHome);
  $('btnStartQuiz').addEventListener('click', startQuiz);
  $('loadingRetryBtn').addEventListener('click', loadQuiz);
  $('btnSaveScore').addEventListener('click', onScoreButton);
  $('btnCopyShare').addEventListener('click', () => shareResults(shareText()));

  $('leaderboardBtn').addEventListener('click', openLeaderboard);
  $('statsBtn').addEventListener('click', () => openView('stats'));
  $('statsBackBtn').addEventListener('click', goBack);
  $('lbBackBtn').addEventListener('click', goBack);
  $('lbTabDay').addEventListener('click', () => switchLbTab('day'));
  $('lbTabWeek').addEventListener('click', () => switchLbTab('week'));
  $('lbPastBtn').addEventListener('click', () => openView('pastWeeks'));
  $('lbPastBackBtn').addEventListener('click', goBack);

  initNextQuiz();
  initSaveFlow({ onOpenLeaderboard: openLeaderboard, onPlayerChange });
}

async function init() {
  limitSplash();
  initIconPack();
  initNav({
    views: {
      home: showHome, game: showGame, stats: showStats, account: showAccount,
      leaderboard: showLeaderboard, pastWeeks: showPastWeeks, pastWeek: showPastWeek,
    },
    onBack: closeSettings,
  });
  bindEvents();
  initSettings({
    onPackChange: redrawIcons, onSwitchPlayer: openSwitchPlayer, onChangePin: openChangePin, onSignOut: signOut,
  });
  injectUIIcons();
  if (await reloadIfNewVersion()) return;

  // ?reset=1 clears all local quiz progress and redirects cleanly
  if (window.location.search.includes('reset=1')) {
    storage.clearAll();
    const url = new URL(window.location.href);
    url.searchParams.delete('reset');
    window.location.href = url.toString();
    return;
  }

  // Non-blocking: bring a signed-in player's streak up to date
  storage.claimOldStreak();
  const savedUser = storage.getSavedUser();
  if (savedUser) syncStreak(savedUser);

  syncReminder(); // non-blocking too

  await loadQuiz();
  hideSplash(); // onto the intro, the results, or the retry button
}

init();
