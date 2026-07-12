/* =========================================================
   QUIZLE – app.js
   Wordle-style daily quiz game logic
   ========================================================= */

'use strict';

// ── SUPABASE ──────────────────────────────────────────────
const SUPABASE_URL = 'https://hdoikttjsbdtnbsinyxb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhkb2lrdHRqc2JkdG5ic2lueXhiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0NDM0ODAsImV4cCI6MjA5MDAxOTQ4MH0.gyaxk7C9KwhB1VO2dXvp83d7w0ai2vs5q0dde6HD160';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ── THEME ────────────────────────────────────────────
function initTheme() {
  const isDark = localStorage.getItem('quizle_dark') === '1';
  if (isDark) document.body.classList.add('dark');
  updateThemeButton(isDark);

  document.getElementById('themeToggle').addEventListener('click', () => {
    const nowDark = document.body.classList.toggle('dark');
    localStorage.setItem('quizle_dark', nowDark ? '1' : '0');
    updateThemeButton(nowDark);
  });
}

function updateThemeButton(isDark) {
  document.getElementById('themeIcon').textContent = isDark ? '○' : '◑';
}

// ── 100-DAY EDITION ───────────────────────────────────────
// Questions are fetched from questions.json via generate-edition-100day.js.
// Only the date constant and the helper live here.
// Future special editions follow the same pattern with their own block.
const EDITION_100DAY_DATE = '2026-07-04';

function isEdition100Day() {
  // Allow ?edition100day=1 in the URL to force-activate for local demo/preview
  if (window.location.search.includes('edition100day=1')) return true;
  return getTodayKey() === EDITION_100DAY_DATE;
}

// ── WORLD CUP SKIN ────────────────────────────────────────
// Pure visual overlay — no gameplay or question changes.
// Active from 2026-07-13 through 2026-07-20 (one day after the WC final).
const WC_START_DATE = '2026-07-13';
const WC_END_DATE   = '2026-07-20'; // inclusive — day after the final (Jul 19)

function isWorldCup() {
  // Allow ?worldcup=1 in the URL to force-activate for local demo/preview
  if (window.location.search.includes('worldcup=1')) return true;
  const today = getTodayKey();
  return today >= WC_START_DATE && today <= WC_END_DATE;
}

// ── STATE ────────────────────────────────────────────────
const state = {
  days: [],          // Loaded from questions.json
  todayData: null,   // { categories: [...] } for today
  todayKey: '',      // 'YYYY-MM-DD'
  catIndex: 0,       // 0, 1, 2 … (current category)
  qIndex: 0,         // current question within category
  answers: [],       // [[true, false, true], ...]
  isFinished: false,
  // Edition-specific dimensions (set in init based on today's data structure)
  totalCats: 3,      // number of categories today
  qPerCat: 3,        // questions per category
  totalQ: 9,         // totalCats * qPerCat
};

// ── DOM REFS ─────────────────────────────────────────────
const $ = id => document.getElementById(id);

const screens = {
  loading: $('screenLoading'),
  intro: $('screenIntro'),
  game: $('screenGame'),
  results: $('screenResults'),
  leaderboard: $('screenLeaderboard'),
  saveScore: $('screenSaveScore'),
};

// ── UTILITIES ────────────────────────────────────────────
function getTodayKey() {
  // Force date calculation to Athens time (Europe/Athens)
  const athensTimeStr = new Date().toLocaleString("en-US", { timeZone: "Europe/Athens" });
  const d = new Date(athensTimeStr);

  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

function getDayIndex(totalDays) {
  const key = getTodayKey();
  const [y, m, d] = key.split('-').map(Number);
  const msPerDay = 86_400_000;

  // Anchor: day index 0 = 2026-03-22 (the first day questions were generated)
  const ANCHOR_EPOCH_DAY = 20534; // Math.floor(Date.UTC(2026, 2, 22) / 86_400_000)
  const epochDays = Math.floor(Date.UTC(y, m - 1, d) / msPerDay);
  const daysSinceAnchor = epochDays - ANCHOR_EPOCH_DAY;

  // If we somehow have more days than questions, wrap around cyclically
  if (daysSinceAnchor >= totalDays) {
    return daysSinceAnchor % totalDays;
  }

  // Before the anchor (shouldn't happen in practice)
  if (daysSinceAnchor < 0) return 0;

  return daysSinceAnchor;
}

function formatDateLabel(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  });
}

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove('screen--active'));
  screens[name].classList.add('screen--active');
}

function goHome() {
  if (hasPlayedToday()) {
    renderResults();
    showScreen('results');
  } else {
    renderIntroScreen();
    showScreen('intro');
  }
}

function showToast(msg, isError = false) {
  const t = $('toast');
  t.textContent = msg;
  t.style.background = isError
    ? 'rgba(239,68,68,0.2)' : 'rgba(34,197,94,0.2)';
  t.style.borderColor = isError
    ? 'rgba(239,68,68,0.5)' : 'rgba(34,197,94,0.5)';
  t.style.color = isError ? '#f87171' : '#4ade80';
  t.classList.add('toast--show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('toast--show'), 2500);
}

// ── LOCALSTORAGE ─────────────────────────────────────────
const LS_PREFIX = 'quizle_';
const LS_ANSWERS_KEY = (key) => `${LS_PREFIX}answers_${key}`;
const LS_FINISHED_KEY = (key) => `${LS_PREFIX}finished_${key}`;
const LS_STREAK_KEY = 'quizle_streak';
const LS_STREAK_LAST = 'quizle_streak_last';
const LS_USER_KEY = 'quizle_user';
const LS_SAVED_KEY = (key) => `${LS_PREFIX}saved_${key}`;
const LS_CROSSDEVICE_KEY = (key) => `${LS_PREFIX}crossdevice_${key}`;
let supabaseStreak = null; // cached { streak, streak_last } for logged-in users

function saveProgress() {
  localStorage.setItem(LS_ANSWERS_KEY(state.todayKey), JSON.stringify(state.answers));
  if (state.isFinished) {
    localStorage.setItem(LS_FINISHED_KEY(state.todayKey), '1');
    updateStreak();
  }
}

function loadProgress() {
  const raw = localStorage.getItem(LS_ANSWERS_KEY(state.todayKey));
  if (raw) {
    try { state.answers = JSON.parse(raw); } catch { }
  }
}

function hasPlayedToday() {
  return !!localStorage.getItem(LS_FINISHED_KEY(state.todayKey));
}

function updateStreak() {
  const user = getSavedUser();
  if (user) {
    updateStreakInSupabase(user); // async, fire-and-forget
    return;
  }
  // Anonymous fallback: localStorage
  const lastKey = localStorage.getItem(LS_STREAK_LAST);
  let streak = parseInt(localStorage.getItem(LS_STREAK_KEY) || '0', 10);
  const todayKey = state.todayKey;

  if (!lastKey) {
    streak = 1;
  } else {
    // Check if lastKey was yesterday
    const [ly, lm, ld] = lastKey.split('-').map(Number);
    const [ty, tm, td] = todayKey.split('-').map(Number);
    const lastMs = Date.UTC(ly, lm - 1, ld);
    const todayMs = Date.UTC(ty, tm - 1, td);
    const diff = (todayMs - lastMs) / 86_400_000;
    if (diff === 1) streak += 1;
    else if (diff > 1) streak = 1;
    // diff === 0 means same day, keep streak unchanged
  }
  localStorage.setItem(LS_STREAK_KEY, String(streak));
  localStorage.setItem(LS_STREAK_LAST, todayKey);
  renderStreak();
}

function getStreak() {
  if (supabaseStreak !== null) return supabaseStreak.streak;
  return parseInt(localStorage.getItem(LS_STREAK_KEY) || '0', 10);
}

async function fetchUserStreak(user) {
  try {
    const { data, error } = await supabaseClient
      .from('users')
      .select('streak, streak_last')
      .eq('id', user.id)
      .single();
    if (error) throw error;
    supabaseStreak = { streak: data.streak ?? 0, streak_last: data.streak_last };
    // Mirror the authoritative DB value to localStorage so the next page load
    // starts with the correct number, avoiding the visible counter flicker.
    localStorage.setItem(LS_STREAK_KEY, String(supabaseStreak.streak));
    if (data.streak_last) localStorage.setItem(LS_STREAK_LAST, data.streak_last);
    renderStreak();
  } catch (e) {
    console.error('Failed to fetch streak from Supabase:', e);
  }
}

async function updateStreakInSupabase(user) {
  try {
    const { data, error } = await supabaseClient
      .from('users')
      .select('streak, streak_last')
      .eq('id', user.id)
      .single();
    if (error) throw error;

    const todayKey = state.todayKey;
    let streak = data.streak ?? 0;
    const lastKey = data.streak_last;

    if (!lastKey) {
      // No previous date recorded — can't know if a gap occurred, so reset to 1.
      streak = 1;
    } else {
      const [ly, lm, ld] = lastKey.split('-').map(Number);
      const [ty, tm, td] = todayKey.split('-').map(Number);
      const lastMs = Date.UTC(ly, lm - 1, ld);
      const todayMs = Date.UTC(ty, tm - 1, td);
      const diff = (todayMs - lastMs) / 86_400_000;
      if (diff === 1) streak += 1;
      else if (diff > 1) streak = 1;
      // diff === 0: same day — update cache but skip the DB write
      if (diff === 0) {
        supabaseStreak = { streak, streak_last: lastKey };
        renderStreak();
        return;
      }
    }

    const { error: updateError } = await supabaseClient
      .from('users')
      .update({ streak, streak_last: todayKey })
      .eq('id', user.id);
    if (updateError) throw updateError;

    supabaseStreak = { streak, streak_last: todayKey };
    renderStreak();
  } catch (e) {
    console.error('Failed to update streak in Supabase:', e);
  }
}

// ── USER IDENTITY ─────────────────────────────────────────
function getSavedUser() {
  try {
    const raw = localStorage.getItem(LS_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveUser(user) {
  localStorage.setItem(LS_USER_KEY, JSON.stringify({ id: user.id, username: user.username }));
}

function clearUser() {
  localStorage.removeItem(LS_USER_KEY);
}

function hasSavedToday() {
  return !!localStorage.getItem(LS_SAVED_KEY(state.todayKey));
}

// ── UTILITIES (HTML) ──────────────────────────────────────
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── LEADERBOARD ───────────────────────────────────────────
let currentLbTab = 'day';

function openLeaderboard() {
  renderLbUserChip();
  switchLbTab('day');
  showScreen('leaderboard');
}

function renderLbUserChip() {
  const user = getSavedUser();
  const chip = $('lbUserChip');
  if (user) {
    chip.innerHTML =
      `<span class="lb-chip">👤 <strong>${escapeHtml(user.username)}</strong></span>`;
  } else {
    chip.innerHTML = '';
  }
}

function showLbState(st, msg = '') {
  $('lbLoading').classList.toggle('hidden', st !== 'loading');
  $('lbList').classList.toggle('hidden', st !== 'list');
  $('lbEmpty').classList.toggle('hidden', st !== 'empty');
  if (msg) $('lbEmpty').textContent = msg;
}

function switchLbTab(tab) {
  currentLbTab = tab;
  $('lbTabDay').classList.toggle('lb-tab--active', tab === 'day');
  $('lbTabWeek').classList.toggle('lb-tab--active', tab === 'week');
  loadLeaderboardData(tab);
}

function getThisMonday() {
  const athensStr = new Date().toLocaleString('en-US', { timeZone: 'Europe/Athens' });
  const d = new Date(athensStr);
  const day = d.getDay(); // 0 = Sun
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

async function loadLeaderboardData(tab) {
  showLbState('loading');
  const currentUser = getSavedUser();
  try {
    if (tab === 'day') {
      await loadDailyLeaderboard(currentUser);
    } else {
      await loadWeeklyLeaderboard(currentUser);
    }
  } catch {
    showLbState('empty', 'Failed to load leaderboard. Try again.');
  }
}

async function loadDailyLeaderboard(currentUser) {
  const today = getTodayKey();
  const { data, error } = await supabaseClient
    .from('scores')
    .select('score, users(id, username)')
    .eq('played_at', today)
    .order('score', { ascending: false });
  if (error) throw error;
  const rows = (data || [])
    .filter(r => r.users)
    .map(r => ({ id: r.users.id, username: r.users.username, score: r.score }));
  renderLeaderboardRows(rows, 'score', currentUser?.id, 'day');
}

async function loadWeeklyLeaderboard(currentUser) {
  const monday = getThisMonday();
  const { data, error } = await supabaseClient
    .from('scores')
    .select('user_id, score, users(id, username)')
    .gte('played_at', monday);
  if (error) throw error;
  const map = new Map();
  for (const row of (data || [])) {
    if (!row.users) continue;
    if (!map.has(row.user_id))
      map.set(row.user_id, { id: row.users.id, username: row.users.username, total: 0 });
    map.get(row.user_id).total += row.score;
  }
  const rows = [...map.values()].sort((a, b) => b.total - a.total);
  renderLeaderboardRows(rows, 'total', currentUser?.id, 'week');
}

function renderLeaderboardRows(rows, scoreKey, currentUserId, tab) {
  if (!rows.length) {
    showLbState('empty', tab === 'day' ? 'No scores yet today.' : 'No scores this week yet.');
    return;
  }
  const medals = ['🥇', '🥈', '🥉'];
  const list = $('lbList');
  list.innerHTML = '';

  let currentRank = 1;
  let prevScore = null;

  rows.forEach((row, i) => {
    if (prevScore !== null && row[scoreKey] < prevScore) {
      currentRank = i + 1;
    }
    prevScore = row[scoreKey];

    const isMe = row.id === currentUserId;
    const li = document.createElement('li');
    li.className = `lb-row${isMe ? ' lb-row--me' : ''}`;
    const rankStr = currentRank <= 3 ? medals[currentRank - 1] : `#${currentRank}`;
    const maxScore = isEdition100Day() ? 14 : 9;
    const scoreStr = scoreKey === 'score' ? `${row[scoreKey]}/${maxScore}` : `${row[scoreKey]} pts`;
    li.innerHTML =
      `<span class="lb-rank${currentRank <= 3 ? ' lb-rank--top' : ''}">${rankStr}</span>` +
      `<span class="lb-username">${escapeHtml(row.username)}${isMe ? ' <span class="lb-you">you</span>' : ''}</span>` +
      `<span class="lb-score">${scoreStr}</span>`;
    list.appendChild(li);
  });
  showLbState('list');
}

// ── PAST LEADERBOARDS ─────────────────────────────────────
let pastPanelView = 'list'; // 'list' | 'week'

function getMondayOfDateStr(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const day = date.getUTCDay(); // 0 = Sun
  date.setUTCDate(date.getUTCDate() + (day === 0 ? -6 : 1 - day));
  return date.toISOString().slice(0, 10);
}

function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatWeekRange(mondayStr, sundayStr) {
  const fmt = str => {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };
  return `${fmt(mondayStr)} – ${fmt(sundayStr)}`;
}

function computePastWeeks(firstDateStr, currentMondayStr) {
  const firstMonday = getMondayOfDateStr(firstDateStr);
  const weeks = [];
  let monday = firstMonday;
  let weekNum = 1;
  while (monday < currentMondayStr) { // exclude current week
    const sunday = addDaysToDateStr(monday, 6);
    weeks.push({ weekNum, monday, sunday });
    monday = addDaysToDateStr(monday, 7);
    weekNum++;
  }
  return weeks;
}

async function openPastLeaderboards() {
  pastPanelView = 'list';
  $('lbMainView').classList.add('hidden');
  $('lbPastPanel').classList.remove('hidden');
  $('lbPastTitle').textContent = 'Past Leaderboards';

  const body = $('lbPastBody');
  body.innerHTML = '<div class="lb-state"><div class="loading-spinner"></div><p class="loading-text">Loading weeks…</p></div>';

  try {
    // Fetch the earliest score date
    const { data: firstRow, error: firstErr } = await supabaseClient
      .from('scores')
      .select('played_at')
      .order('played_at', { ascending: true })
      .limit(1)
      .single();
    if (firstErr) throw firstErr;

    const currentMonday = getThisMonday();
    const pastWeeks = computePastWeeks(firstRow.played_at, currentMonday);

    if (!pastWeeks.length) {
      body.innerHTML = '<p class="lb-empty-msg">No past weeks yet.</p>';
      return;
    }

    // Fetch all scores for past weeks in one query to determine winners
    const firstMonday = pastWeeks[0].monday;
    const lastSunday = pastWeeks[pastWeeks.length - 1].sunday;
    const { data: allScores, error: scoresErr } = await supabaseClient
      .from('scores')
      .select('user_id, score, played_at, users(id, username)')
      .gte('played_at', firstMonday)
      .lte('played_at', lastSunday);
    if (scoresErr) throw scoresErr;

    // Compute winner per week
    const weekWinners = new Map(); // weekNum → username
    for (const week of pastWeeks) {
      const weekScores = (allScores || []).filter(r =>
        r.played_at >= week.monday && r.played_at <= week.sunday && r.users
      );
      const totals = new Map();
      for (const r of weekScores) {
        totals.set(r.user_id, {
          username: r.users.username,
          total: (totals.get(r.user_id)?.total ?? 0) + r.score
        });
      }
      if (totals.size) {
        const sorted = [...totals.values()].sort((a, b) => b.total - a.total);
        const topScore = sorted[0].total;
        const winners = sorted.filter(u => u.total === topScore).map(u => u.username);
        weekWinners.set(week.weekNum, winners);
      }
    }

    renderPastWeekList(pastWeeks, body, weekWinners);
  } catch {
    body.innerHTML = '<p class="lb-empty-msg">Failed to load. Try again.</p>';
  }
}

function renderPastWeekList(pastWeeks, body, weekWinners = new Map()) {
  pastPanelView = 'list';
  $('lbPastTitle').textContent = 'Past Leaderboards';

  const container = document.createElement('div');
  container.className = 'lb-week-list';

  // Show most recent week first
  [...pastWeeks].reverse().forEach(week => {
    const btn = document.createElement('button');
    btn.className = 'lb-week-item';
    const winners = weekWinners.get(week.weekNum); // string[] | undefined
    const winnerChips = winners && winners.length
      ? winners.slice().sort((a, b) => a.length - b.length).map(name =>
          `<span class="lb-week-winner">🏆 <strong>${escapeHtml(name)}</strong></span>`
        ).join('')
      : '';
    btn.innerHTML =
      `<span class="lb-week-num">Week ${week.weekNum}</span>` +
      `<span class="lb-week-range">${formatWeekRange(week.monday, week.sunday)}</span>` +
      `<span class="lb-week-winners-wrap"><span class="lb-week-winners-inner">${winnerChips}</span></span>` +
      `<span class="lb-week-arrow">›</span>`;
    btn.addEventListener('click', () => openPastWeekScores(week, pastWeeks, weekWinners));
    container.appendChild(btn);
  });

  body.innerHTML = '';
  body.appendChild(container);
}

async function openPastWeekScores(week, pastWeeks, weekWinners = new Map()) {
  pastPanelView = 'week';
  $('lbPastTitle').textContent = `Week ${week.weekNum}`;

  const body = $('lbPastBody');
  body.innerHTML = '<div class="lb-state"><div class="loading-spinner"></div><p class="loading-text">Loading…</p></div>';

  // Store for back navigation
  $('lbPastBackBtn')._pastWeeks = pastWeeks;
  $('lbPastBackBtn')._weekWinners = weekWinners;

  try {
    const { data, error } = await supabaseClient
      .from('scores')
      .select('user_id, score, users(id, username)')
      .gte('played_at', week.monday)
      .lte('played_at', week.sunday);
    if (error) throw error;

    const currentUser = getSavedUser();
    const map = new Map();
    for (const row of (data || [])) {
      if (!row.users) continue;
      if (!map.has(row.user_id))
        map.set(row.user_id, { id: row.users.id, username: row.users.username, total: 0 });
      map.get(row.user_id).total += row.score;
    }
    const rows = [...map.values()].sort((a, b) => b.total - a.total);

    if (!rows.length) {
      body.innerHTML = '<p class="lb-empty-msg">No scores for this week.</p>';
      return;
    }

    const medals = ['🥇', '🥈', '🥉'];
    const ol = document.createElement('ol');
    ol.className = 'lb-list';

    let currentRank = 1, prevScore = null;
    rows.forEach((row, i) => {
      if (prevScore !== null && row.total < prevScore) currentRank = i + 1;
      prevScore = row.total;
      const isMe = currentUser && row.id === currentUser.id;
      const li = document.createElement('li');
      li.className = `lb-row${isMe ? ' lb-row--me' : ''}`;
      const rankStr = currentRank <= 3 ? medals[currentRank - 1] : `#${currentRank}`;
      li.innerHTML =
        `<span class="lb-rank${currentRank <= 3 ? ' lb-rank--top' : ''}">${rankStr}</span>` +
        `<span class="lb-username">${escapeHtml(row.username)}${isMe ? ' <span class="lb-you">you</span>' : ''}</span>` +
        `<span class="lb-score">${row.total} pts</span>`;
      ol.appendChild(li);
    });

    body.innerHTML = '';
    body.appendChild(ol);
  } catch {
    body.innerHTML = '<p class="lb-empty-msg">Failed to load. Try again.</p>';
  }
}

function onPastBackBtn() {
  if (pastPanelView === 'week') {
    // Return to week list using stored data
    const pastWeeks = $('lbPastBackBtn')._pastWeeks;
    const weekWinners = $('lbPastBackBtn')._weekWinners || new Map();
    renderPastWeekList(pastWeeks, $('lbPastBody'), weekWinners);
  } else {
    // Return to main leaderboard
    $('lbPastPanel').classList.add('hidden');
    $('lbMainView').classList.remove('hidden');
  }
}

// ── SAVE FLOW ─────────────────────────────────────────────
let saveFlowSelectedUser = null;

async function hashPIN(pin) {
  const msgBuffer = new TextEncoder().encode(pin);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function getPinValue(ids) {
  return ids.map(id => $(id).value).join('');
}

function clearPinInputs(ids) {
  ids.forEach(id => { $(id).value = ''; });
}

function setupPinInputs(ids) {
  ids.forEach((id, i) => {
    const el = $(id);
    el.addEventListener('input', () => {
      el.value = el.value.replace(/\D/g, '').slice(-1);
      if (el.value && i < ids.length - 1) $(ids[i + 1]).focus();
    });
    el.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !el.value && i > 0) $(ids[i - 1]).focus();
    });
  });
}

function showSavePanel(name) {
  ['Loading', 'Identity', 'Users', 'Pin', 'Register', 'Done'].forEach(p =>
    $(`savePanel${p}`).classList.add('hidden')
  );
  $(`savePanel${name}`).classList.remove('hidden');
}

async function openSaveFlow() {
  showScreen('saveScore');
  // Block re-saving after a score is already locked in for today
  if (hasSavedToday()) {
    showSaveDone(false, getSavedUser() || { username: '' }, 0);
    return;
  }
  const savedUser = getSavedUser();
  if (savedUser) {
    $('saveIdentityName').textContent = savedUser.username;
    showSavePanel('Identity');
    return;
  }
  await loadSaveUserList();
}

async function loadSaveUserList() {
  showSavePanel('Loading');
  try {
    const users = await fetchActiveUsers();
    renderUserList(users);
    showSavePanel('Users');
  } catch {
    showToast('Failed to load users. Try again.', true);
    showScreen('results');
  }
}

async function fetchActiveUsers() {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 7);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  const { data, error } = await supabaseClient
    .from('scores')
    .select('user_id, played_at, users(id, username)')
    .gte('played_at', cutoffStr);
  if (error) throw error;
  const map = new Map();
  for (const row of (data || [])) {
    if (row.users && !map.has(row.user_id))
      map.set(row.user_id, { id: row.users.id, username: row.users.username });
  }
  return [...map.values()].sort((a, b) =>
    a.username.localeCompare(b.username, undefined, { sensitivity: 'base' })
  );
}

function renderUserList(users) {
  const list = $('saveUserList');
  list.innerHTML = '';
  if (!users.length) {
    list.innerHTML = '<p class="save-no-users">No active players yet.</p>';
    return;
  }
  users.forEach(user => {
    const btn = document.createElement('button');
    btn.className = 'save-user-item';
    btn.textContent = user.username;
    btn.addEventListener('click', () => onSelectUser(user));
    list.appendChild(btn);
  });
}

function onSelectUser(user) {
  saveFlowSelectedUser = user;
  $('pinUsername').textContent = user.username;
  clearPinInputs(['pinD1', 'pinD2', 'pinD3', 'pinD4']);
  $('pinError').classList.add('hidden');
  showSavePanel('Pin');
  $('pinD1').focus();
}

async function onLoginSubmit() {
  const pin = getPinValue(['pinD1', 'pinD2', 'pinD3', 'pinD4']);
  const errEl = $('pinError');
  if (pin.length < 4) {
    errEl.textContent = 'Enter all 4 digits.';
    errEl.classList.remove('hidden');
    return;
  }
  const btn = $('pinSubmitBtn');
  btn.disabled = true; btn.textContent = 'Checking…';
  try {
    const hashed = await hashPIN(pin);
    const { data, error } = await supabaseClient
      .from('users')
      .select('id, username, pin_hash')
      .eq('username_normalized', saveFlowSelectedUser.username.toLowerCase())
      .single();
    if (error || !data || data.pin_hash !== hashed) {
      errEl.textContent = 'Wrong PIN.';
      errEl.classList.remove('hidden');
      clearPinInputs(['pinD1', 'pinD2', 'pinD3', 'pinD4']);
      $('pinD1').focus();
      return;
    }
    const user = { id: data.id, username: data.username };
    saveUser(user);
    await trySaveScore(user);
  } catch {
    showToast('Something went wrong. Try again.', true);
  } finally {
    btn.disabled = false; btn.textContent = 'Confirm';
  }
}

async function onRegisterSubmit() {
  const usernameRaw = $('regUsername').value.trim();
  const pin = getPinValue(['regPinD1', 'regPinD2', 'regPinD3', 'regPinD4']);
  const pinConfirm = getPinValue(['regConD1', 'regConD2', 'regConD3', 'regConD4']);
  const errEl = $('regError');
  errEl.classList.add('hidden');
  const fail = msg => { errEl.textContent = msg; errEl.classList.remove('hidden'); };
  if (!usernameRaw) return fail('Please enter a username.');
  if (!/^\d{4}$/.test(pin)) return fail('PIN must be exactly 4 digits.');
  if (pin !== pinConfirm) return fail("PINs don't match.");
  const usernameNormalized = usernameRaw.toLowerCase();
  const btn = $('regSubmitBtn');
  btn.disabled = true; btn.textContent = 'Creating…';
  try {
    const { data: existing } = await supabaseClient
      .from('users').select('id').eq('username_normalized', usernameNormalized).maybeSingle();
    if (existing) return fail('Username already taken.');
    const pin_hash = await hashPIN(pin);
    const { data: newUser, error } = await supabaseClient
      .from('users')
      .insert({ username: usernameRaw, username_normalized: usernameNormalized, pin_hash, created_at: new Date().toISOString() })
      .select('id, username').single();
    if (error) throw error;
    saveUser(newUser);
    await trySaveScore(newUser);
  } catch (e) {
    if ($('regError').classList.contains('hidden')) showToast('Registration failed. Try again.', true);
  } finally {
    btn.disabled = false; btn.textContent = 'Create & Save Score';
  }
}

async function trySaveScore(user) {
  showSavePanel('Loading');
  const today = getTodayKey();
  try {
    const { data: existing } = await supabaseClient
      .from('scores').select('id, score').eq('user_id', user.id).eq('played_at', today).maybeSingle();
    if (existing) {
      // Sync the real DB score to localStorage AND in-memory state so that
      // navigating back to the results screen shows the correct score immediately,
      // not whatever the user scored in a re-play on this device.
      const syncedAnswers = buildAnswersFromScore(existing.score);
      state.answers = syncedAnswers;
      localStorage.setItem(LS_SAVED_KEY(today), '1');
      localStorage.setItem(LS_CROSSDEVICE_KEY(today), '1');
      localStorage.setItem(LS_ANSWERS_KEY(today), JSON.stringify(syncedAnswers));
      showSaveDone(false, user, 0);
      return;
    }
    const totalCorrect = state.answers.reduce((s, arr) => s + arr.filter(Boolean).length, 0);
    const { error } = await supabaseClient
      .from('scores').insert({ user_id: user.id, score: totalCorrect, played_at: today });
    if (error) throw error;
    localStorage.setItem(LS_SAVED_KEY(today), '1');
    await updateStreakInSupabase(user); // sync streak now that user is confirmed logged in
    showSaveDone(true, user, totalCorrect);
  } catch {
    showToast('Could not save score. Try again.', true);
    showScreen('results');
  }
}

function showSaveDone(success, user, score) {
  $('saveDoneIcon').textContent = success ? '🎉' : '📋';
  const nameHtml = user.username ? `, <strong>${escapeHtml(user.username)}</strong>` : '';
  $('saveDoneMsg').innerHTML = success
    ? `Score saved! <strong>${escapeHtml(user.username)}</strong> scored <strong>${score}/9</strong> today.`
    : `You've already saved a score today${nameHtml}.`;
  renderLbUserChip();
  showSavePanel('Done');
}

// ── EMOJI RESULT ─────────────────────────────────────────
function buildEmojiText() {
  const { todayData, answers, todayKey } = state;
  const dateLabel = formatDateLabel(todayKey);
  let correct = 0;
  const header = isEdition100Day()
    ? `🎉 Quizle · 100 Day Edition – ${dateLabel}`
    : `🧩 Quizle – ${dateLabel}`;
  let lines = [header, ''];

  if (localStorage.getItem(LS_CROSSDEVICE_KEY(todayKey))) {
    // Score was saved from another device — per-question data unavailable.
    if (isEdition100Day()) {
      const items = [];
      todayData.categories.forEach(cat => {
        items.push(`${cat.emoji}⬛`);
      });
      const chunkSize = 3;
      for (let i = 0; i < items.length; i += chunkSize) {
        lines.push(items.slice(i, i + chunkSize).join('  '));
      }
      lines.push('');
      todayData.categories.forEach((cat, ci) => {
        correct += (answers[ci] || []).filter(Boolean).length;
      });
      lines.push(`Score: ${correct}/${state.totalQ}`);
      lines.push('📱 Played on another device');
    } else {
      todayData.categories.forEach(cat => lines.push(`${cat.emoji} ${cat.name}`));
      lines.push('');
      todayData.categories.forEach((cat, ci) => {
        correct += (answers[ci] || []).filter(Boolean).length;
      });
      lines.push(`Score: ${correct}/${state.totalQ}`);
      lines.push('📱 Played on another device');
    }
  } else {
    if (isEdition100Day()) {
      const items = [];
      todayData.categories.forEach((cat, ci) => {
        const catCorrect = (answers[ci] || []).filter(Boolean).length;
        correct += catCorrect;
        const resultEmoji = (answers[ci] || [])[0] ? '🟩' : '🟥';
        items.push(`${cat.emoji}${resultEmoji}`);
      });
      const chunkSize = 3;
      for (let i = 0; i < items.length; i += chunkSize) {
        lines.push(items.slice(i, i + chunkSize).join('  '));
      }
      lines.push('');
      lines.push(`Score: ${correct}/${state.totalQ}`);
    } else {
      const hit = isWorldCup() ? '⚽' : '🟩';
      const miss = isWorldCup() ? '🧤' : '🟥';
      let hatTricks = 0;
      todayData.categories.forEach((cat, ci) => {
        const row = (answers[ci] || []).map(a => a ? hit : miss).join('');
        const catCorrect = (answers[ci] || []).filter(Boolean).length;
        correct += catCorrect;
        if (catCorrect === 3) hatTricks++;
        lines.push(`${cat.emoji} ${cat.name}`);
        lines.push(row);
        lines.push('');
      });
      if (isWorldCup() && hatTricks > 0) {
        lines.push(`Hat-tricks: ${'🎩'.repeat(hatTricks)}`);
      }
      lines.push(`Score: ${correct}/${state.totalQ}`);
    }
  }

  lines.push('Play at quizle.me');
  return lines.join('\n');
}

// ── RENDER FUNCTIONS ─────────────────────────────────────
function renderStreak() {
  const s = getStreak();
  $('streakCount').textContent = s;
}

function renderHeader() {
  $('dateBadge').textContent = formatDateLabel(state.todayKey);
  renderStreak();
}

function renderIntroScreen() {
  // Update subtitle for edition-specific format
  const subLabel = $('introSubLabel');
  if (subLabel && isEdition100Day()) {
    subLabel.textContent = `${state.totalCats} categories · 1 question each · 1 special day`;
  }

  const preview = $('introCategoryPreview');
  preview.innerHTML = '';
  state.todayData.categories.forEach(cat => {
    const pill = document.createElement('div');
    pill.className = 'intro-cat-pill';
    pill.innerHTML = `<span>${cat.emoji}</span><span>${cat.name}</span>`;
    preview.appendChild(pill);
  });
}

function renderCategoryTabs() {
  const tabsEl = $('categoryTabs');
  tabsEl.innerHTML = '';
  state.todayData.categories.forEach((cat, ci) => {
    const tab = document.createElement('div');
    tab.className = 'category-tab';
    if (ci === state.catIndex) tab.classList.add('tab--active');
    if (ci < state.catIndex) tab.classList.add('tab--done');

    // Dots for questions — 1 per question in this category
    const catAnswers = state.answers[ci] || [];
    const dotsHtml = Array.from({ length: state.qPerCat }, (_, qi) => {
      let cls = 'tab-dot dot--pending';
      if (qi < catAnswers.length) {
        cls = catAnswers[qi] ? 'tab-dot dot--correct' : 'tab-dot dot--wrong';
      }
      return `<div class="${cls}"></div>`;
    }).join('');

    tab.innerHTML = `
      <span class="tab-emoji">${cat.emoji}</span>
      <span class="tab-label">${cat.name}</span>
      <div class="tab-dots">${dotsHtml}</div>`;
    tabsEl.appendChild(tab);
  });

  // On the 100-day edition, scroll the active tab into view (14 tabs)
  if (isEdition100Day()) {
    const activeTab = tabsEl.querySelector('.tab--active');
    if (activeTab) activeTab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
}

function renderCategoryBanner() {
  const cat = state.todayData.categories[state.catIndex];
  $('catEmoji').textContent = cat.emoji;
  $('catName').textContent = cat.name;
  $('catQCount').textContent = `Question ${state.qIndex + 1} of ${state.qPerCat}`;
}

function renderProgress() {
  const total = state.totalQ;
  const done = state.answers.reduce((s, arr) => s + arr.length, 0);
  const pct = (done / total) * 100;
  $('progressFill').style.width = `${pct}%`;
  $('progressLabel').textContent = `${done} / ${total}`;
}

function renderQuestion() {
  const cat = state.todayData.categories[state.catIndex];
  const q = cat.questions[state.qIndex];
  const letters = ['A', 'B', 'C', 'D'];

  $('questionNumber').textContent =
    `Category ${state.catIndex + 1} · Question ${state.qIndex + 1}`;
  $('questionText').textContent = q.q;
  $('catQCount').textContent = `Question ${state.qIndex + 1} of ${state.qPerCat}`;

  const grid = $('optionsGrid');
  grid.innerHTML = '';
  q.options.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.id = `opt_${i}`;
    btn.innerHTML = `<span class="option-letter">${letters[i]}</span><span class="option-text">${opt}</span>`;
    btn.addEventListener('click', () => onOptionClick(i, q.answer, btn));
    grid.appendChild(btn);
  });

  $('questionCard').style.opacity = '1';
}

function onOptionClick(selectedIdx, correctIdx, clickedBtn) {
  // Lock all buttons
  document.querySelectorAll('.option-btn').forEach(b => { b.disabled = true; });

  const isCorrect = selectedIdx === correctIdx;

  // Mark selected
  clickedBtn.classList.add(isCorrect ? 'option--correct' : 'option--wrong');

  // Reveal correct answer if wrong
  if (!isCorrect) {
    const correctBtn = $(`opt_${correctIdx}`);
    if (correctBtn) correctBtn.classList.add('option--reveal-correct');
  }

  // Save answer to state
  if (!state.answers[state.catIndex]) state.answers[state.catIndex] = [];
  state.answers[state.catIndex].push(isCorrect);

  // Update tab dots live
  renderCategoryTabs();
  renderProgress();
  saveProgress();

  // AUTO-ADVANCE: Instead of a manual "Next" button, we move to the 
  // next question or results screen automatically after a short delay.
  setTimeout(() => {
    onNext();
  }, 1500);
}

function onNext() {
  const isLastQ = state.qIndex === state.qPerCat - 1;
  const isLastCat = state.catIndex === state.totalCats - 1;

  if (isLastQ && isLastCat) {
    // Finished all questions!
    state.isFinished = true;
    saveProgress();
    renderResults();
    showScreen('results');
    return;
  }

  if (isLastQ) {
    // Move to next category
    state.catIndex++;
    state.qIndex = 0;
  } else {
    state.qIndex++;
  }

  renderCategoryTabs();
  renderCategoryBanner();
  renderProgress();
  renderQuestion();
}

// ── RESULTS SCREEN ────────────────────────────────────────
function renderResults() {
  const { answers, todayData } = state;
  const crossDevice = !!localStorage.getItem(LS_CROSSDEVICE_KEY(state.todayKey));
  let totalCorrect = 0;
  const catResults = todayData.categories.map((cat, ci) => {
    const catAnswers = answers[ci] || [];
    const cc = catAnswers.filter(Boolean).length;
    totalCorrect += cc;
    return { cat, catAnswers, cc };
  });

  // 100-Day Edition results banner
  const edition100dayResultsBanner = $('edition100dayResultsBanner');
  if (edition100dayResultsBanner)
    edition100dayResultsBanner.classList.toggle('hidden', !isEdition100Day());

  // Trophy — World Cup skin swaps geometric symbols for football-themed ones
  const pct = totalCorrect / state.totalQ;
  if (isWorldCup()) {
    $('resultsTrophy').textContent = pct === 1 ? '🏆' : pct >= 0.7 ? '⚽' : pct >= 0.4 ? '🌍' : '🥅';
  } else {
    $('resultsTrophy').textContent = pct === 1 ? '◆' : pct >= 0.7 ? '◈' : pct >= 0.4 ? '◇' : '○';
  }
  $('resultsScore').textContent = `${totalCorrect} / ${state.totalQ}`;

  // Per-category breakdown
  const catEl = $('resultsCategories');
  catEl.innerHTML = '';

  if (crossDevice) {
    todayData.categories.forEach(cat => {
      const row = document.createElement('div');
      row.className = 'result-category-row';
      row.innerHTML = `
        <span class="result-cat-emoji">${cat.emoji}</span>
        <span class="result-cat-name">${cat.name}</span>
        <div class="result-cat-dots"></div>
        <span class="result-cat-score">—</span>`;
      catEl.appendChild(row);
    });
    const note = document.createElement('p');
    note.className = 'cross-device-note';
    note.textContent = 'Detailed breakdown unavailable (saved from another device).';
    catEl.appendChild(note);
  } else {
    const hitDot  = isWorldCup() ? '⚽' : '🟩';
    const missDot = isWorldCup() ? '🧤' : '🟥';
    catResults.forEach(({ cat, catAnswers, cc }) => {
      const row = document.createElement('div');
      row.className = 'result-category-row';
      const dotsHtml = catAnswers.map(a =>
        `<div class="result-dot">${a ? hitDot : missDot}</div>`
      ).join('');
      row.innerHTML = `
        <span class="result-cat-emoji">${cat.emoji}</span>
        <span class="result-cat-name">${cat.name}</span>
        <div class="result-cat-dots">${dotsHtml}</div>
        <span class="result-cat-score">${cc}/${state.qPerCat}</span>`;
      catEl.appendChild(row);
    });
  }


  // Share button — hidden when score came from another device.
  $('btnCopyShare').classList.toggle('hidden', crossDevice);

  // Reveal leaderboard button in header now that quiz is done
  $('leaderboardBtn').classList.remove('hidden');
}

// ── SHARE / COPY ──────────────────────────────────────────
async function shareResults(text) {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return; // native share sheet handled it
    } catch (e) {
      if (e.name === 'AbortError') return; // user cancelled — do nothing
      // Other error: fall through to clipboard
    }
  }
  // Clipboard fallback (desktop / unsupported browsers)
  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied to clipboard! 🎉');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select(); document.execCommand('copy');
    document.body.removeChild(ta);
    showToast('Copied to clipboard! 🎉');
  }
}

// ── MULTI-DEVICE HELPERS ──────────────────────────────────
/**
 * Reconstructs a 3×3 answers array from just the stored total score (0–9).
 * Since per-question data isn't saved in the DB we distribute correct answers
 * left-to-right across categories so that the displayed total is accurate.
 * e.g. score=7 → [[T,T,T],[T,T,T],[T,F,F]]
 */
function buildAnswersFromScore(score) {
  const total = Math.max(0, Math.min(9, score || 0));
  const answers = [];
  let remaining = total;
  for (let ci = 0; ci < 3; ci++) {
    const catCorrect = Math.min(3, remaining);
    remaining -= catCorrect;
    const row = [];
    for (let qi = 0; qi < 3; qi++) row.push(qi < catCorrect);
    answers.push(row);
  }
  return answers;
}

// ── INIT ──────────────────────────────────────────────────
async function init() {
  // Check for updates to bypass stubborn PWA caches
  try {
    const verRes = await fetch(`version.json?t=${Date.now()}`);
    if (verRes.ok) {
      const verData = await verRes.json();
      const CURRENT_VERSION = 'worldcup_v2';
      if (verData.version && verData.version !== CURRENT_VERSION) {
        console.log('New version detected. Force reloading...');
        window.location.reload();
        return;
      }
    }
  } catch (e) {
    // Silently ignore if offline
  }

  // Utility: appending ?reset=1 to the URL clears all quiz progress and refreshes
  if (window.location.search.includes('reset=1')) {
    localStorage.clear();
    const url = new URL(window.location.href);
    url.searchParams.delete('reset');
    window.location.href = url.toString();
    return;
  }
  state.todayKey = getTodayKey();
  initTheme();
  renderHeader();

  // Fetch streak from Supabase for logged-in users (non-blocking)
  const savedUser = getSavedUser();
  if (savedUser) fetchUserStreak(savedUser);

  // Fetch questions
  let data;
  try {
    const res = await fetch('questions.json?v=worldcup');
    data = await res.json();
  } catch (e) {
    showToast('Failed to load questions. Please refresh.', true);
    return;
  }

  state.days = data.days;
  const dayIdx = getDayIndex(state.days.length);
  state.todayData = state.days[dayIdx];

  // ── 100-Day Edition ────────────────────────────────────
  // Questions come from questions.json (generate-celebration.js).
  // This block only activates the visual/UI layer for this edition.
  if (isEdition100Day()) {
    state.todayKey = EDITION_100DAY_DATE;
    const celebDay = state.days.find(d => d.date === EDITION_100DAY_DATE);
    if (celebDay) {
      state.todayData = celebDay;
    }
    document.body.classList.add('edition-100day');
    const badge = $('edition100dayBadge');
    const banner = $('edition100dayBanner');
    if (badge) badge.classList.remove('hidden');
    if (banner) banner.classList.remove('hidden');
  }
  // ──────────────────────────────────────────────────────

  // ── World Cup Skin ─────────────────────────────────────
  // Visual-only overlay: gradient bg, football emojis, themed share text.
  // No question or gameplay changes.
  if (isWorldCup()) {
    document.body.classList.add('world-cup');

    // Swap favicon + apple-touch-icon to the WC version
    const WC_ICON = 'favicon-worldcup.png';
    document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')
      .forEach(el => { el.href = WC_ICON; });

    // Update the PWA manifest icon paths so installed app icons refresh
    const manifestLink = document.querySelector('link[rel="manifest"]');
    if (manifestLink) {
      fetch(manifestLink.href)
        .then(r => r.json())
        .then(manifest => {
          manifest.icons = manifest.icons.map(ic => ({ ...ic, src: WC_ICON }));
          const blob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
          manifestLink.href = URL.createObjectURL(blob);
        })
        .catch(() => {}); // non-critical — silently ignore if manifest unavailable
    }

    const lbBtn = $('leaderboardBtn');
    if (lbBtn) lbBtn.textContent = '⚽';
  }
  // ──────────────────────────────────────────────────────

  // Set game dimensions from today's data
  state.totalCats = state.todayData.categories.length;
  state.qPerCat   = state.todayData.categories[0].questions.length;
  state.totalQ    = state.totalCats * state.qPerCat;

  // Initialize answers structure (one empty array per category)
  state.answers = Array.from({ length: state.totalCats }, () => []);

  // Check if already played locally
  if (hasPlayedToday()) {
    loadProgress();
    renderResults();
    showScreen('results');
    return;
  }

  // ── Multi-device check ────────────────────────────────────
  // If the user is logged in but hasn't finished on THIS device yet, check
  // whether they already saved a score today from another device. If so,
  // jump straight to the results screen with the leaderboard button visible
  // so they don't have to play through the quiz just to see the leaderboard.
  if (savedUser) {
    try {
      const { data: existingScore } = await supabaseClient
        .from('scores')
        .select('score, played_at')
        .eq('user_id', savedUser.id)
        .eq('played_at', state.todayKey)
        .maybeSingle();

      if (existingScore) {
        // Mark locally as finished so subsequent page loads skip this check
        localStorage.setItem(LS_FINISHED_KEY(state.todayKey), '1');
        localStorage.setItem(LS_SAVED_KEY(state.todayKey), '1');
        localStorage.setItem(LS_CROSSDEVICE_KEY(state.todayKey), '1');
        // Build a best-effort answer grid from the stored total score.
        // Individual question answers aren't in the DB, so we distribute the
        // correct answers across categories (fills from the front).
        state.answers = buildAnswersFromScore(existingScore.score);
        // Persist answers so subsequent page loads (hasPlayedToday → loadProgress)
        // find the data and don't fall back to the empty [[], [], []] default.
        localStorage.setItem(LS_ANSWERS_KEY(state.todayKey), JSON.stringify(state.answers));
        state.isFinished = true;
        renderResults();
        showScreen('results');
        return;
      }
    } catch (e) {
      // Network / Supabase error — silently continue to normal intro flow.
      console.warn('Multi-device score check failed, continuing normally:', e);
    }
  }
  // ─────────────────────────────────────────────────────────

  // Load partial progress (if page was refreshed mid-game)
  loadProgress();

  // Restore state from partial progress
  if (state.answers.some(arr => arr.length > 0)) {
    // Figure out where we left off
    for (let ci = 0; ci < state.totalCats; ci++) {
      if ((state.answers[ci] || []).length < state.qPerCat) {
        state.catIndex = ci;
        state.qIndex = state.answers[ci]?.length || 0;
        break;
      }
    }
  }

  // Show intro
  renderIntroScreen();
  showScreen('intro');
}

// ── BIND EVENTS ───────────────────────────────────────────
document.querySelector('.logo-text').addEventListener('click', goHome);
$('btnStartQuiz').addEventListener('click', () => {
  showScreen('game');
  renderCategoryTabs();
  renderCategoryBanner();
  renderProgress();
  renderQuestion();
});

$('btnCopyShare').addEventListener('click', () => {
  shareResults(buildEmojiText());
});

$('leaderboardBtn').addEventListener('click', openLeaderboard);
$('lbBackBtn').addEventListener('click', () => { renderResults(); showScreen('results'); });
$('lbTabDay').addEventListener('click', () => switchLbTab('day'));
$('lbTabWeek').addEventListener('click', () => switchLbTab('week'));
$('lbPastBtn').addEventListener('click', openPastLeaderboards);
$('lbPastBackBtn').addEventListener('click', onPastBackBtn);

// Save flow
$('btnSaveScore').addEventListener('click', openSaveFlow);
$('saveBackBtn').addEventListener('click', () => showScreen('results'));
$('saveConfirmBtn').addEventListener('click', () => trySaveScore(getSavedUser()));
$('saveSwitchBtn').addEventListener('click', async () => { clearUser(); await loadSaveUserList(); });
$('saveCreateBtn').addEventListener('click', () => {
  $('regUsername').value = '';
  clearPinInputs(['regPinD1','regPinD2','regPinD3','regPinD4']);
  clearPinInputs(['regConD1','regConD2','regConD3','regConD4']);
  $('regError').classList.add('hidden');
  showSavePanel('Register');
  $('regUsername').focus();
});
$('pinSubmitBtn').addEventListener('click', onLoginSubmit);
$('pinBackBtn').addEventListener('click', () => showSavePanel('Users'));
$('regSubmitBtn').addEventListener('click', onRegisterSubmit);
$('regBackBtn').addEventListener('click', () => showSavePanel('Users'));
$('saveDoneLbBtn').addEventListener('click', openLeaderboard);
$('saveDoneResultsBtn').addEventListener('click', () => { renderResults(); showScreen('results'); });

// PIN auto-advance
setupPinInputs(['pinD1','pinD2','pinD3','pinD4']);
setupPinInputs(['regPinD1','regPinD2','regPinD3','regPinD4']);
setupPinInputs(['regConD1','regConD2','regConD3','regConD4']);

// Kick off
init();
