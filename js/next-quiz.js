// When the day changes with the page open: the countdown under the results,
// which turns into a button, and opening the new quiz by itself where nothing
// would be lost.

import { $, isScreenActive } from './ui.js';
import { state, countAnswered } from './state.js';
import { isSaved, loadPendingSaves } from './storage.js';
import { getTodayKey, minutesToNextDay, formatMinutes } from './dates.js';

const UPDATE_MS = 10_000;

export const isNewDay   = () => !!state.loadedOn && getTodayKey() !== state.loadedOn;
export const openNewDay = () => window.location.reload();

/** Whether leaving the quiz on show loses nothing: no game under way, no score left to save. */
function canLeave() {
  if (isScreenActive('saveScore')) return false;
  if (countAnswered(state.answers) >= state.totalQ) {
    return isSaved(state.todayKey) || state.todayKey in loadPendingSaves(); // the next visit saves it
  }
  return isScreenActive('intro') || countAnswered(state.answers) === 0;
}

/** The page came back to the front, perhaps the morning after. */
function onVisible() {
  if (document.visibilityState !== 'visible') return;
  if (isNewDay() && navigator.onLine && canLeave()) openNewDay();
}

export function renderNextQuiz() {
  const ready = isNewDay();
  $('nextQuiz').textContent = ready ? 'A new quiz is ready!' : `Next quiz in ${formatMinutes(minutesToNextDay())}`;
  $('btnNextQuiz').classList.toggle('hidden', !ready);
}

export function initNextQuiz() {
  const update = () => { if (isScreenActive('results')) renderNextQuiz(); };
  setInterval(update, UPDATE_MS);
  document.addEventListener('visibilitychange', update); // timers pause in background tabs
  document.addEventListener('visibilitychange', onVisible);
  $('btnNextQuiz').addEventListener('click', openNewDay);
  // sw.js: the reminder was tapped, so they want today's quiz whatever is on show
  navigator.serviceWorker?.addEventListener('message', e => {
    if (e.data === 'open-today' && isNewDay()) openNewDay();
  });
}
