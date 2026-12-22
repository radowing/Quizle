// Small DOM helpers shared by every screen.

import { TOAST_DURATION_MS } from './config.js';

export const $ = id => document.getElementById(id);

const SCREEN_IDS = {
  loading:     'screenLoading',
  intro:       'screenIntro',
  game:        'screenGame',
  results:     'screenResults',
  leaderboard: 'screenLeaderboard',
  saveScore:   'screenSaveScore',
  stats:       'screenStats',
};

/**
 * Shows one screen and moves focus to its heading, so keyboard and screen
 * reader users start at the top of the new screen. The game screen focuses
 * its question instead (render/game.js), and the first load keeps focus
 * where the browser put it.
 */
export function showScreen(name) {
  const firstLoad = isScreenActive('loading');
  for (const id of Object.values(SCREEN_IDS)) $(id).classList.remove('screen--active');
  const screen = $(SCREEN_IDS[name]);
  screen.classList.add('screen--active');
  if (!firstLoad && name !== 'game') focusHeading(screen);
}

/** Focuses the first visible heading inside `container`. */
export function focusHeading(container) {
  const heading = [...container.querySelectorAll('h1[tabindex], h2[tabindex]')]
    .find(h => h.offsetParent !== null);
  heading?.focus({ preventScroll: true });
}

/** The name of the screen on show. */
export function activeScreen() {
  return Object.keys(SCREEN_IDS).find(isScreenActive);
}

export function isScreenActive(name) {
  return $(SCREEN_IDS[name]).classList.contains('screen--active');
}

let toastTimer = null;

export function showToast(msg, isError = false) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.toggle('toast--error', isError);
  t.classList.toggle('toast--ok', !isError);
  t.classList.add('toast--show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('toast--show'), TOAST_DURATION_MS);
}

/** Reads `msg` out to screen readers (an assertive live region). */
export function announce(msg) {
  const el = $('srAnnouncer');
  if (!el) return;
  // Clear first so the same message twice in a row is still read
  el.textContent = '';
  requestAnimationFrame(() => { el.textContent = msg; });
}

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
