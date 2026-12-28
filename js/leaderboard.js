// Leaderboards: today, this week, and past weeks with their winners.
// Totals and ranks are computed in the database (see the SQL functions in
// supabase/migrations/); the app only renders the rows it gets back.

import { $, showScreen, escapeHtml } from './ui.js';
import { state } from './state.js';
import { getTodayKey, getMondayOfDateStr, formatWeekRange } from './dates.js';
import { rpc, supabaseErrorMessage } from './supabase.js';
import { getSavedUser } from './storage.js';
import { getIcon } from './icons.js';
import { openView, currentEntry } from './nav.js';

// ── Rendering ─────────────────────────────────────────────
const medal = rank => `<span class="icon-slot">${getIcon(['medal_gold', 'medal_silver', 'medal_bronze'][rank - 1])}</span>`;

/**
 * Fills a list element with rows of { user_id, username, rank, … };
 * `formatScore(row)` gives the score text.
 */
function renderRankedList(listEl, rows, formatScore, currentUserId) {
  listEl.innerHTML = '';
  for (const row of rows) {
    const isMe = currentUserId != null && row.user_id === currentUserId;
    const top  = row.rank <= 3;
    const li   = document.createElement('li');
    li.className = `lb-row${isMe ? ' lb-row--me' : ''}`;
    li.innerHTML =
      `<span class="lb-rank${top ? ' lb-rank--top' : ''}">${top ? medal(row.rank) : `#${row.rank}`}</span>` +
      `<span class="lb-username">${escapeHtml(row.username)}${isMe ? ' <span class="lb-you">you</span>' : ''}</span>` +
      `<span class="lb-score">${formatScore(row)}</span>`;
    listEl.appendChild(li);
  }
}

const thisMonday = () => getMondayOfDateStr(getTodayKey());

// ── Data ──────────────────────────────────────────────────
// Every answer is kept until the page closes. A screen that was loaded before
// shows it at once, asks again in the background and redraws if it changed.
const answers  = new Map(); // key → rows
const requests = new Map(); // key → the latest unfinished request

const keyOf = (name, args) => `${name} ${JSON.stringify(args)}`;

/** Asks the database; `fresh` doesn't settle for a request that is already on its way. */
function fetchRows(name, args, { fresh = false } = {}) {
  const key = keyOf(name, args);
  if (!fresh && requests.has(key)) return requests.get(key);
  const isLatest = () => requests.get(key) === request;
  const request = rpc(name, args)
    .then(rows => {
      if (isLatest()) answers.set(key, rows);
      return rows;
    })
    .finally(() => { if (isLatest()) requests.delete(key); });
  requests.set(key, request);
  return request;
}

/**
 * Shows the kept rows, or `showLoading()` without any, and then the fresh ones.
 * `isCurrent()` says whether the screen still shows what was asked for.
 */
async function showRows(name, args, { showLoading, render, showError, isCurrent }) {
  const kept = answers.get(keyOf(name, args));
  if (kept) render(kept); else showLoading();
  try {
    const rows = await fetchRows(name, args);
    if (isCurrent() && JSON.stringify(rows) !== JSON.stringify(kept)) render(rows);
  } catch (e) {
    if (isCurrent() && !kept) showError(e);
  }
}

const dailyQuery  = () => ['daily_leaderboard', { day: getTodayKey() }];
const weeklyQuery = () => ['weekly_leaderboard', { monday: thisMonday() }];

/** Loads both tabs ahead of time; `fresh` replaces what is kept, after a new score. */
export function preloadLeaderboards({ fresh = false } = {}) {
  for (const [name, args] of [dailyQuery(), weeklyQuery()]) {
    if (!fresh && answers.has(keyOf(name, args))) continue;
    if (fresh) answers.delete(keyOf(name, args));
    fetchRows(name, args, { fresh }).catch(() => {}); // opening the leaderboard asks again
  }
}

// ── Current leaderboards ──────────────────────────────────
let currentLbTab = 'day';

export function openLeaderboard() {
  currentLbTab = 'day';
  openView('leaderboard');
}

/** The leaderboard view, on the tab it was left at. */
export function showLeaderboard() {
  preloadLeaderboards();
  showPanel('lbMainView');
  switchLbTab(currentLbTab);
  showScreen('leaderboard');
}

/** The screen has two parts: today and this week, or the past weeks. */
function showPanel(id) {
  for (const panel of ['lbMainView', 'lbPastPanel']) $(panel).classList.toggle('hidden', panel !== id);
}

function showLbState(st, msg = '') {
  $('lbLoading').classList.toggle('hidden', st !== 'loading');
  $('lbList').classList.toggle('hidden', st !== 'list');
  $('lbEmpty').classList.toggle('hidden', st !== 'empty');
  if (msg) $('lbEmpty').textContent = msg;
}

export function switchLbTab(tab) {
  currentLbTab = tab;
  for (const [id, name] of [['lbTabDay', 'day'], ['lbTabWeek', 'week']]) {
    $(id).classList.toggle('lb-tab--active', tab === name);
    $(id).setAttribute('aria-selected', String(tab === name));
  }
  loadLeaderboardData(tab);
}

/** Reloads whatever the leaderboard screen shows (after an icon pack change). */
export function refreshLeaderboard() {
  const entry = currentEntry();
  if (entry.view === 'pastWeeks') showPastWeeks();
  else if (entry.view === 'pastWeek') showPastWeek(entry);
  else loadLeaderboardData(currentLbTab);
}

function loadLeaderboardData(tab) {
  const isDay = tab === 'day';
  return showRows(...(isDay ? dailyQuery() : weeklyQuery()), {
    isCurrent:   () => currentLbTab === tab,
    showLoading: () => showLbState('loading'),
    showError:   e => showLbState('empty', supabaseErrorMessage(e, 'Failed to load leaderboard. Try again.')),
    render: rows => {
      if (!rows.length) {
        showLbState('empty', isDay ? 'No scores yet today.' : 'No scores this week yet.');
        return;
      }
      const format = isDay ? row => `${row.score}/${state.totalQ}` : row => `${row.total} pts`;
      renderRankedList($('lbList'), rows, format, getSavedUser()?.id);
      showLbState('list');
    },
  });
}

// ── Past leaderboards ─────────────────────────────────────
const loadingHtml = text => `<div class="lb-state"><div class="loading-spinner"></div><p class="loading-text">${text}</p></div>`;
const messageHtml = text => `<p class="lb-empty-msg">${text}</p>`;

function setPastTitle(title) {
  $('lbPastTitle').textContent = title;
  $('lbPastTitle').focus({ preventScroll: true });
}

/** The past weeks view. */
export function showPastWeeks() {
  showPanel('lbPastPanel');
  showScreen('leaderboard');
  setPastTitle('Past Leaderboards');
  const body = $('lbPastBody');
  return showRows('past_week_winners', { current_monday: thisMonday() }, {
    isCurrent:   () => currentEntry().view === 'pastWeeks',
    showLoading: () => { body.innerHTML = loadingHtml('Loading weeks…'); },
    showError:   e => { body.innerHTML = messageHtml(supabaseErrorMessage(e, 'Failed to load. Try again.')); },
    render:      renderPastWeekList,
  });
}

function renderPastWeekList(pastWeeks) {
  const body = $('lbPastBody');
  if (!pastWeeks.length) {
    body.innerHTML = messageHtml('No past weeks yet.');
    return;
  }
  const container = document.createElement('div');
  container.className = 'lb-week-list';

  // [{ week_num, monday, sunday, winners }] comes oldest first: show the most recent on top
  [...pastWeeks].reverse().forEach(week => {
    const btn   = document.createElement('button');
    btn.className = 'lb-week-item';
    const names = week.winners || [];
    const winnerChips = names.slice().sort((a, b) => a.length - b.length).map(name =>
      `<span class="lb-week-winner"><span class="icon-slot">${getIcon('trophy')}</span> <strong>${escapeHtml(name)}</strong></span>`
    ).join('');
    btn.innerHTML =
      `<span class="lb-week-num">Week ${week.week_num}</span>` +
      `<span class="lb-week-range">${formatWeekRange(week.monday, week.sunday)}</span>` +
      `<span class="lb-week-winners-wrap"><span class="lb-week-winners-inner">${winnerChips}</span></span>` +
      `<span class="lb-week-arrow" aria-hidden="true">›</span>`;
    btn.addEventListener('click', () => openView('pastWeek', { num: week.week_num, monday: week.monday }));
    container.appendChild(btn);
  });

  body.innerHTML = '';
  body.appendChild(container);
}

/** The view of one past week. */
export function showPastWeek({ num, monday }) {
  showPanel('lbPastPanel');
  showScreen('leaderboard');
  setPastTitle(`Week ${num}`);
  const body = $('lbPastBody');
  return showRows('weekly_leaderboard', { monday }, {
    isCurrent:   () => currentEntry().monday === monday,
    showLoading: () => { body.innerHTML = loadingHtml('Loading…'); },
    showError:   e => { body.innerHTML = messageHtml(supabaseErrorMessage(e, 'Failed to load. Try again.')); },
    render: rows => {
      if (!rows.length) {
        body.innerHTML = messageHtml('No scores for this week.');
        return;
      }
      const ol = document.createElement('ol');
      ol.className = 'lb-list';
      renderRankedList(ol, rows, row => `${row.total} pts`, getSavedUser()?.id);
      body.innerHTML = '';
      body.appendChild(ol);
    },
  });
}
