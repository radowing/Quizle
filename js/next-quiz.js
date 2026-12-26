// The line under the results: a countdown to the next quiz, or a button to
// play it if the page stayed open past midnight.

import { $, isScreenActive } from './ui.js';
import { state } from './state.js';
import { getTodayKey, minutesToNextDay, formatMinutes } from './dates.js';

const UPDATE_MS = 10_000;

export function renderNextQuiz() {
  const ready = getTodayKey() !== state.loadedOn;
  $('nextQuiz').textContent = ready ? 'A new quiz is ready!' : `Next quiz in ${formatMinutes(minutesToNextDay())}`;
  $('btnNextQuiz').classList.toggle('hidden', !ready);
}

export function initNextQuiz() {
  const update = () => { if (isScreenActive('results')) renderNextQuiz(); };
  setInterval(update, UPDATE_MS);
  document.addEventListener('visibilitychange', update); // timers pause in background tabs
  $('btnNextQuiz').addEventListener('click', () => window.location.reload());
}
