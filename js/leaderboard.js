// Leaderboards: today, this week, and past weeks with their winners.

import { $, showScreen, escapeHtml } from './ui.js';
import { state } from './state.js';
import { getTodayKey, getMondayOfDateStr, addDaysToDateStr, formatWeekRange } from './dates.js';
import { getSupabase, supabaseErrorMessage } from './supabase.js';
import { getSavedUser } from './storage.js';
import { getIcon } from './icons.js';

// ── Pure helpers ──────────────────────────────────────────
/**
 * Sums scores per user from rows of { user_id, score, users: { id, username } }.
 * Rows without a user are skipped. Returns [{ id, username, total }], highest first.
 */
export function sumScoresByUser(rows) {
  const totals = new Map();
  for (const row of rows || []) {
    if (!row.users) continue;
    if (!totals.has(row.user_id)) totals.set(row.user_id, { id: row.users.id, username: row.users.username, total: 0 });
    totals.get(row.user_id).total += row.score;
  }
  return [...totals.values()].sort((a, b) => b.total - a.total);
}

/** Adds a competition rank (1, 1, 3, …) to rows already sorted by `key`, highest first. */
export function rankRows(rows, key) {
  let rank = 1;
  return rows.map((row, i) => {
    if (i > 0 && row[key] < rows[i - 1][key]) rank = i + 1;
    return { ...row, rank };
  });
}

/** The username(s) with the top total, or [] when there are none. */
export function topUsernames(totals) {
  if (!totals.length) return [];
  return totals.filter(u => u.total === totals[0].total).map(u => u.username);
}

/** Full Monday–Sunday weeks from the week of `firstDateStr` up to, not including, `currentMondayStr`. */
export function computePastWeeks(firstDateStr, currentMondayStr) {
  const weeks = [];
  let monday  = getMondayOfDateStr(firstDateStr);
  let weekNum = 1;
  while (monday < currentMondayStr) {
    weeks.push({ weekNum, monday, sunday: addDaysToDateStr(monday, 6) });
    monday = addDaysToDateStr(monday, 7);
    weekNum++;
  }
  return weeks;
}

// ── Rendering ─────────────────────────────────────────────
const medal = rank => `<span class="icon-slot">${getIcon(['medal_gold', 'medal_silver', 'medal_bronze'][rank - 1])}</span>`;

/** Fills a list element with ranked rows; `formatScore(row)` gives the score text. */
function renderRankedList(listEl, rows, key, formatScore, currentUserId) {
  listEl.innerHTML = '';
  for (const row of rankRows(rows, key)) {
    const isMe = currentUserId != null && row.id === currentUserId;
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
  $('lbTabDay').classList.toggle('lb-tab--active', tab === 'day');
  $('lbTabWeek').classList.toggle('lb-tab--active', tab === 'week');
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
    const rows = tab === 'day' ? await fetchDailyRows() : await fetchWeeklyRows();
    if (!rows.length) {
      showLbState('empty', tab === 'day' ? 'No scores yet today.' : 'No scores this week yet.');
      return;
    }
    const format = tab === 'day' ? row => `${row.score}/${state.totalQ}` : row => `${row.score} pts`;
    renderRankedList($('lbList'), rows, 'score', format, currentUserId);
    showLbState('list');
  } catch (e) {
    showLbState('empty', supabaseErrorMessage(e, 'Failed to load leaderboard. Try again.'));
  }
}

async function fetchDailyRows() {
  const { data, error } = await (await getSupabase())
    .from('scores')
    .select('score, users(id, username)')
    .eq('played_at', getTodayKey())
    .order('score', { ascending: false });
  if (error) throw error;
  return (data || []).filter(r => r.users).map(r => ({ id: r.users.id, username: r.users.username, score: r.score }));
}

async function fetchWeeklyRows() {
  const { data, error } = await (await getSupabase())
    .from('scores')
    .select('user_id, score, users(id, username)')
    .gte('played_at', thisMonday());
  if (error) throw error;
  return sumScoresByUser(data).map(r => ({ ...r, score: r.total }));
}

// ── Past leaderboards ─────────────────────────────────────
let pastPanelView = 'list'; // 'list' | 'week'
let pastWeeksCache = { weeks: [], winners: new Map() };

const loadingHtml = text => `<div class="lb-state"><div class="loading-spinner"></div><p class="loading-text">${text}</p></div>`;
const messageHtml = text => `<p class="lb-empty-msg">${text}</p>`;

export async function openPastLeaderboards() {
  pastPanelView = 'list';
  $('lbMainView').classList.add('hidden');
  $('lbPastPanel').classList.remove('hidden');
  $('lbPastTitle').textContent = 'Past Leaderboards';

  const body = $('lbPastBody');
  body.innerHTML = loadingHtml('Loading weeks…');

  try {
    const { data: firstRow, error: firstErr } = await (await getSupabase())
      .from('scores')
      .select('played_at')
      .order('played_at', { ascending: true })
      .limit(1)
      .single();
    if (firstErr) throw firstErr;

    const pastWeeks = computePastWeeks(firstRow.played_at, thisMonday());
    if (!pastWeeks.length) {
      body.innerHTML = messageHtml('No past weeks yet.');
      return;
    }

    // Fetch all scores for every past week in one query to determine winners
    const { data: allScores, error: scoresErr } = await (await getSupabase())
      .from('scores')
      .select('user_id, score, played_at, users(id, username)')
      .gte('played_at', pastWeeks[0].monday)
      .lte('played_at', pastWeeks[pastWeeks.length - 1].sunday);
    if (scoresErr) throw scoresErr;

    const winners = new Map(); // weekNum → string[]
    for (const week of pastWeeks) {
      const weekScores = (allScores || []).filter(r => r.played_at >= week.monday && r.played_at <= week.sunday);
      const top = topUsernames(sumScoresByUser(weekScores));
      if (top.length) winners.set(week.weekNum, top);
    }

    pastWeeksCache = { weeks: pastWeeks, winners };
    renderPastWeekList();
  } catch (e) {
    body.innerHTML = messageHtml(supabaseErrorMessage(e, 'Failed to load. Try again.'));
  }
}

function renderPastWeekList() {
  const { weeks, winners } = pastWeeksCache;
  pastPanelView = 'list';
  $('lbPastTitle').textContent = 'Past Leaderboards';

  const container = document.createElement('div');
  container.className = 'lb-week-list';

  // Most recent week first
  [...weeks].reverse().forEach(week => {
    const btn   = document.createElement('button');
    btn.className = 'lb-week-item';
    const names = winners.get(week.weekNum) || [];
    const winnerChips = names.slice().sort((a, b) => a.length - b.length).map(name =>
      `<span class="lb-week-winner"><span class="icon-slot">${getIcon('trophy')}</span> <strong>${escapeHtml(name)}</strong></span>`
    ).join('');
    btn.innerHTML =
      `<span class="lb-week-num">Week ${week.weekNum}</span>` +
      `<span class="lb-week-range">${formatWeekRange(week.monday, week.sunday)}</span>` +
      `<span class="lb-week-winners-wrap"><span class="lb-week-winners-inner">${winnerChips}</span></span>` +
      `<span class="lb-week-arrow">›</span>`;
    btn.addEventListener('click', () => openPastWeekScores(week));
    container.appendChild(btn);
  });

  const body = $('lbPastBody');
  body.innerHTML = '';
  body.appendChild(container);
}

async function openPastWeekScores(week) {
  pastPanelView = 'week';
  $('lbPastTitle').textContent = `Week ${week.weekNum}`;

  const body = $('lbPastBody');
  body.innerHTML = loadingHtml('Loading…');

  try {
    const { data, error } = await (await getSupabase())
      .from('scores')
      .select('user_id, score, users(id, username)')
      .gte('played_at', week.monday)
      .lte('played_at', week.sunday);
    if (error) throw error;

    const rows = sumScoresByUser(data);
    if (!rows.length) {
      body.innerHTML = messageHtml('No scores for this week.');
      return;
    }
    const ol = document.createElement('ol');
    ol.className = 'lb-list';
    renderRankedList(ol, rows, 'total', row => `${row.total} pts`, getSavedUser()?.id);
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
  }
}
