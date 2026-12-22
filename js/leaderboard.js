// Leaderboards: today, this week, and past weeks with their winners.
// Totals and ranks are computed in the database (see the SQL functions in
// supabase/migrations/); the app only renders the rows it gets back.

import { $, showScreen, escapeHtml, focusHeading } from './ui.js';
import { state } from './state.js';
import { getTodayKey, getMondayOfDateStr, formatWeekRange } from './dates.js';
import { rpc, supabaseErrorMessage } from './supabase.js';
import { getSavedUser } from './storage.js';
import { getIcon } from './icons.js';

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

// ── Current leaderboards ──────────────────────────────────
let currentLbTab = 'day';

export function openLeaderboard() {
  renderLbUserChip();
  switchLbTab('day');
  showScreen('leaderboard');
}

export function renderLbUserChip() {
  const user = getSavedUser();
  $('lbUserChip').innerHTML = user
    ? `<span class="lb-chip"><span class="icon-slot">${getIcon('user')}</span> <strong>${escapeHtml(user.username)}</strong></span>`
    : '';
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
  if (!$('lbPastPanel').classList.contains('hidden')) openPastLeaderboards();
  else loadLeaderboardData(currentLbTab);
}

async function loadLeaderboardData(tab) {
  showLbState('loading');
  const currentUserId = getSavedUser()?.id;
  try {
    const rows = tab === 'day'
      ? await rpc('daily_leaderboard', { day: getTodayKey() })
      : await rpc('weekly_leaderboard', { monday: thisMonday() });
    if (!rows.length) {
      showLbState('empty', tab === 'day' ? 'No scores yet today.' : 'No scores this week yet.');
      return;
    }
    const format = tab === 'day' ? row => `${row.score}/${state.totalQ}` : row => `${row.total} pts`;
    renderRankedList($('lbList'), rows, format, currentUserId);
    showLbState('list');
  } catch (e) {
    showLbState('empty', supabaseErrorMessage(e, 'Failed to load leaderboard. Try again.'));
  }
}

// ── Past leaderboards ─────────────────────────────────────
let pastPanelView = 'list'; // 'list' | 'week'
let pastWeeks = []; // [{ week_num, monday, sunday, winners }], oldest first

const loadingHtml = text => `<div class="lb-state"><div class="loading-spinner"></div><p class="loading-text">${text}</p></div>`;
const messageHtml = text => `<p class="lb-empty-msg">${text}</p>`;

export async function openPastLeaderboards() {
  pastPanelView = 'list';
  $('lbMainView').classList.add('hidden');
  $('lbPastPanel').classList.remove('hidden');
  $('lbPastTitle').textContent = 'Past Leaderboards';
  $('lbPastTitle').focus({ preventScroll: true });

  const body = $('lbPastBody');
  body.innerHTML = loadingHtml('Loading weeks…');

  try {
    pastWeeks = await rpc('past_week_winners', { current_monday: thisMonday() });
    if (!pastWeeks.length) {
      body.innerHTML = messageHtml('No past weeks yet.');
      return;
    }
    renderPastWeekList();
  } catch (e) {
    body.innerHTML = messageHtml(supabaseErrorMessage(e, 'Failed to load. Try again.'));
  }
}

function renderPastWeekList() {
  pastPanelView = 'list';
  $('lbPastTitle').textContent = 'Past Leaderboards';
  $('lbPastTitle').focus({ preventScroll: true });

  const container = document.createElement('div');
  container.className = 'lb-week-list';

  // Most recent week first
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
    btn.addEventListener('click', () => openPastWeekScores(week));
    container.appendChild(btn);
  });

  const body = $('lbPastBody');
  body.innerHTML = '';
  body.appendChild(container);
}

async function openPastWeekScores(week) {
  pastPanelView = 'week';
  $('lbPastTitle').textContent = `Week ${week.week_num}`;
  $('lbPastTitle').focus({ preventScroll: true });

  const body = $('lbPastBody');
  body.innerHTML = loadingHtml('Loading…');

  try {
    const rows = await rpc('weekly_leaderboard', { monday: week.monday });
    if (!rows.length) {
      body.innerHTML = messageHtml('No scores for this week.');
      return;
    }
    const ol = document.createElement('ol');
    ol.className = 'lb-list';
    renderRankedList(ol, rows, row => `${row.total} pts`, getSavedUser()?.id);
    body.innerHTML = '';
    body.appendChild(ol);
  } catch (e) {
    body.innerHTML = messageHtml(supabaseErrorMessage(e, 'Failed to load. Try again.'));
  }
}

export function onPastBackBtn() {
  if (pastPanelView === 'week') {
    renderPastWeekList();
  } else {
    $('lbPastPanel').classList.add('hidden');
    $('lbMainView').classList.remove('hidden');
    focusHeading($('lbMainView'));
  }
}
