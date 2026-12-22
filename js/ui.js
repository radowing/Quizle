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
};

export function showScreen(name) {
  for (const id of Object.values(SCREEN_IDS)) $(id).classList.remove('screen--active');
  $(SCREEN_IDS[name]).classList.add('screen--active');
}

export function isScreenActive(name) {
  return $(SCREEN_IDS[name]).classList.contains('screen--active');
}

let toastTimer = null;

export function showToast(msg, isError = false) {
  const t = $('toast');
  t.textContent       = msg;
  t.style.background  = isError ? 'rgba(239,68,68,0.2)' : 'rgba(34,197,94,0.2)';
  t.style.borderColor = isError ? 'rgba(239,68,68,0.5)' : 'rgba(34,197,94,0.5)';
  t.style.color       = isError ? '#f87171'              : '#4ade80';
  t.classList.add('toast--show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('toast--show'), TOAST_DURATION_MS);
}

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
