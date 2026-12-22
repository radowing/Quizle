/* =========================================================
   QUIZLE – js/main.js
   Entry point: wires the page together and starts the quiz.
   ========================================================= */

import { $, isScreenActive } from './ui.js';
import { state } from './state.js';
import * as storage from './storage.js';
import { initIconPack, cycleIconPack, getIcon } from './icons.js';
import { fetchUserStreak } from './progress.js';
import { buildShareText, shareResults } from './share.js';
import { formatDateLabel } from './dates.js';
import { loadQuiz, goHome, startQuiz, showResults } from './quiz.js';
import { injectUIIcons } from './render/icons.js';
import { renderIntroScreen } from './render/intro.js';
import { renderCategoryTabs, renderCategoryBanner, pickOption } from './render/game.js';
import { renderResults } from './render/results.js';
import {
  openLeaderboard, switchLbTab, openPastLeaderboards, onPastBackBtn, renderLbUserChip, refreshLeaderboard,
} from './leaderboard.js';
import { initSaveFlow, refreshSaveDoneIcon } from './save-flow.js';
import { openStats, closeStats, refreshStats } from './stats-screen.js';

// ── Theme ─────────────────────────────────────────────────
function updateThemeButton(isDark) {
  $('themeIcon').innerHTML = getIcon(isDark ? 'theme_dark' : 'theme_light');
}

function initTheme() {
  const isDark = storage.isDarkTheme();
  if (isDark) document.body.classList.add('dark');
  updateThemeButton(isDark);
  $('themeToggle').addEventListener('click', () => {
    const nowDark = document.body.classList.toggle('dark');
    storage.storeDarkTheme(nowDark);
    updateThemeButton(nowDark);
  });
}

// ── Icon pack toggle ─────────────────────────────────────
// Switches between the emoji and SVG packs across the app without a reload.
function initStyleToggle() {
  $('styleToggleBtn')?.addEventListener('click', () => {
    cycleIconPack();
    injectUIIcons();
    renderLbUserChip();
    if (isScreenActive('intro')) renderIntroScreen();
    if (isScreenActive('game')) {
      renderCategoryTabs();
      renderCategoryBanner();
    }
    if (isScreenActive('results')) renderResults();
    if (isScreenActive('leaderboard')) refreshLeaderboard();
    refreshStats();
    refreshSaveDoneIcon();
  });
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

function bindEvents() {
  document.addEventListener('keydown', onKeydown);
  document.querySelector('.logo-text').addEventListener('click', goHome);
  $('btnStartQuiz').addEventListener('click', startQuiz);
  $('loadingRetryBtn').addEventListener('click', loadQuiz);
  $('btnCopyShare').addEventListener('click', () => shareResults(shareText()));

  $('leaderboardBtn').addEventListener('click', openLeaderboard);
  $('statsBtn').addEventListener('click', openStats);
  $('btnStats').addEventListener('click', openStats);
  $('statsBackBtn').addEventListener('click', closeStats);
  $('lbBackBtn').addEventListener('click', showResults);
  $('lbTabDay').addEventListener('click', () => switchLbTab('day'));
  $('lbTabWeek').addEventListener('click', () => switchLbTab('week'));
  $('lbPastBtn').addEventListener('click', openPastLeaderboards);
  $('lbPastBackBtn').addEventListener('click', onPastBackBtn);

  initSaveFlow({ onShowResults: showResults, onOpenLeaderboard: openLeaderboard });
}

async function init() {
  initIconPack();
  bindEvents();
  initStyleToggle();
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

  initTheme();

  // Non-blocking: fetch the Supabase streak for signed-in players
  const savedUser = storage.getSavedUser();
  if (savedUser) fetchUserStreak(savedUser);

  await loadQuiz();
}

init();
