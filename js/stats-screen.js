// Statistics screen: gathers the player's days (this device, plus scores
// saved from other devices when signed in) and draws js/stats.js results.

import { $, showScreen, activeScreen, isScreenActive, escapeHtml } from './ui.js';
import { QUESTIONS_DIR } from './config.js';
import { state } from './state.js';
import { EDITIONS } from './editions.js';
import { fetchUserScores } from './supabase.js';
import * as storage from './storage.js';
import { getStreak } from './progress.js';
import { getCategoryIcon } from './icons.js';
import { mergeDays, computeStats, STANDARD_TOTAL } from './stats.js';

const FETCH_CONCURRENCY = 4;
const SPECIAL_DAYS = EDITIONS.map(e => e.questionsDate).filter(Boolean);

let returnTo = 'intro';
let last     = null; // { stats, user, remoteFailed } of the last render, for icon pack changes

/** This device's finished days with their answers. */
function localDays() {
  return storage.finishedDays()
    .map(day => ({ day, answers: storage.loadAnswers(day), crossDevice: storage.isCrossDevice(day) }))
    .filter(d => Array.isArray(d.answers) && d.answers.length);
}

/**
 * Category names for every day with real answers. Older days predate the
 * stored names, so their question files are read once and remembered.
 */
async function categoriesFor(days) {
  const map     = storage.loadDayCategories();
  const missing = days.filter(d => d.answers && !map[d.day]).map(d => d.day);
  let changed   = false;

  const fetchOne = async day => {
    try {
      const res = await fetch(`${QUESTIONS_DIR}/${day}.json`);
      if (!res.ok) return;
      const data = await res.json();
      map[day] = data.categories.map(c => c.name);
      changed  = true;
    } catch {
      // A missing or unreadable file only leaves that day out of the categories
    }
  };
  for (let i = 0; i < missing.length; i += FETCH_CONCURRENCY) {
    await Promise.all(missing.slice(i, i + FETCH_CONCURRENCY).map(fetchOne));
  }
  if (changed) storage.storeDayCategories(map);
  return map;
}

export async function openStats() {
  if (!isScreenActive('stats')) returnTo = activeScreen() || 'intro';
  showScreen('stats');
  $('statsNote').textContent = '';
  $('statsBody').innerHTML =
    '<div class="lb-state"><div class="loading-spinner" aria-hidden="true"></div><p class="loading-text">Loading statistics…</p></div>';

  const user = storage.getSavedUser();
  let remote = [];
  let remoteFailed = false;
  if (user) {
    try {
      remote = await fetchUserScores(user.id);
    } catch (e) {
      console.warn('Could not load saved scores for stats:', e);
      remoteFailed = true;
    }
  }

  const days = mergeDays(localDays(), remote, SPECIAL_DAYS);
  const categoriesByDay = await categoriesFor(days);
  const today = storage.isFinished(state.todayKey) ? state.todayKey : null;
  const stats = computeStats({ days, categoriesByDay, currentStreak: getStreak(), today });
  last = { stats, user, remoteFailed };
  renderStats(last);
}

/** Back to where it was opened from; `onGame` puts the game back on show. */
export function closeStats({ onGame }) {
  if (returnTo === 'game') onGame();
  else showScreen(returnTo);
}

/** Redraws the screen in the current icon pack. */
export function refreshStats() {
  if (last && isScreenActive('stats')) renderStats(last);
}

const stat = (num, label) =>
  `<div class="stat"><div class="stat-num">${num}</div><div class="stat-label">${label}</div></div>`;

function categoryCard(kind, cat) {
  const label = kind === 'best' ? '✓ Best' : '✗ Worst';
  return `<div class="cat-card cat-card--${kind}">
      <div class="cat-card-label">${label}</div>
      <div class="cat-card-name"><span class="icon-slot" aria-hidden="true">${getCategoryIcon(cat.name)}</span>${escapeHtml(cat.name)}</div>
      <div class="cat-card-pct">${Math.round(cat.pct * 100)}% · ${cat.right} of ${cat.total} right</div>
    </div>`;
}

function renderStats({ stats, user, remoteFailed }) {
  const body = $('statsBody');
  if (!stats.played) {
    body.innerHTML = '<p class="lb-empty-msg">Play your first quiz to see your statistics.</p>';
    return;
  }

  const average = stats.average == null ? '–' : `${stats.average.toFixed(1)}<small>/${STANDARD_TOTAL}</small>`;
  const max     = Math.max(1, ...stats.distribution);
  const bars    = stats.distribution.map((count, score) => {
    const today = score === stats.todayScore;
    const width = Math.max(8, (count / max) * 100);
    const games = `${count} game${count === 1 ? '' : 's'}`;
    return `<li class="dist-row" aria-label="${score} right: ${games}${today ? ' (today)' : ''}">
        <span class="dist-score" aria-hidden="true">${score}</span>
        <span class="dist-bar${today ? ' dist-bar--today' : ''}" style="width:${width}%" aria-hidden="true">${count}</span>
      </li>`;
  }).join('');

  const cats = stats.best
    ? `<div class="cats">${categoryCard('best', stats.best)}${stats.worst ? categoryCard('worst', stats.worst) : ''}</div>`
    : '<p class="stats-empty">Play a few more days to see your best and worst categories.</p>';

  $('statsNote').textContent =
    !user        ? 'Games on this device only.' :
    remoteFailed ? "Couldn't load scores from your other devices." :
                   'Scores from all your devices, categories from this one only.';

  body.innerHTML = `
    <div class="stats-grid">
      ${stat(stats.played, 'Played')}
      ${stat(average, 'Average')}
      ${stat(stats.currentStreak, 'Current<br>streak')}
      ${stat(stats.bestStreak, 'Best<br>streak')}
    </div>
    <h2 class="stats-h">Score distribution</h2>
    <ol class="dist" start="0">${bars}</ol>
    <h2 class="stats-h">Categories</h2>
    ${cats}`;
}
