/* =========================================================
   QUIZLE – js/app.js
   Wordle-style daily quiz game logic
   ========================================================= */

'use strict';

// ── APP CONFIG ────────────────────────────────────────────
const QUESTIONS_DIR     = 'questions';       // per-day JSON files: questions/YYYY-MM-DD.json
const APP_TIMEZONE      = 'Europe/Athens';   // all date logic anchored here
const MS_PER_DAY        = 86_400_000;
const AUTO_ADVANCE_MS   = 1500;              // delay before auto-advancing after an answer
const TOAST_DURATION_MS = 2500;             // how long a toast notification stays visible
const ACTIVE_USER_DAYS  = 30;              // look-back window for "active users" in the Save flow

// ── SUPABASE ──────────────────────────────────────────────
const SUPABASE_URL      = 'https://hdoikttjsbdtnbsinyxb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhkb2lrdHRqc2JkdG5ic2lueXhiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0NDM0ODAsImV4cCI6MjA5MDAxOTQ4MH0.gyaxk7C9KwhB1VO2dXvp83d7w0ai2vs5q0dde6HD160';

// supabase-js is pinned and checked with Subresource Integrity. To upgrade, change
// the version and the hash together:
//   openssl dgst -sha384 -binary dist/umd/supabase.js | openssl base64 -A
const SUPABASE_JS_URL   = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js';
const SUPABASE_JS_SRI   = 'sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p';
const SUPABASE_LOAD_TIMEOUT_MS = 8000;
const SUPABASE_UNAVAILABLE_MSG = 'Leaderboard is unavailable right now. Try again later.';

class SupabaseUnavailableError extends Error {}

let supabasePromise = null;

/**
 * Loads supabase-js on first use and resolves to the shared client. The quiz
 * itself never depends on it. A failed load is forgotten, so the next call retries.
 */
function getSupabase() {
  supabasePromise ??= loadSupabase().catch(err => {
    supabasePromise = null;
    throw err;
  });
  return supabasePromise;
}

function loadSupabase() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = reason => {
      clearTimeout(timer);
      script.remove();
      console.warn('Supabase is unavailable:', reason);
      reject(new SupabaseUnavailableError(reason));
    };
    const timer = setTimeout(() => fail('supabase-js timed out'), SUPABASE_LOAD_TIMEOUT_MS);

    script.onload = () => {
      clearTimeout(timer);
      try {
        resolve(window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY));
      } catch (e) {
        fail(e.message);
      }
    };
    script.onerror     = () => fail('supabase-js failed to load');
    script.src         = SUPABASE_JS_URL;
    script.integrity   = SUPABASE_JS_SRI;
    script.crossOrigin = 'anonymous';
    document.head.appendChild(script);
  });
}

/** Picks the message to show when a Supabase-backed action fails. */
function supabaseErrorMessage(err, fallback) {
  return err instanceof SupabaseUnavailableError ? SUPABASE_UNAVAILABLE_MSG : fallback;
}

// ── THEME ─────────────────────────────────────────────────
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
  const el = document.getElementById('themeIcon');
  el.innerHTML = isDark ? getIcon('theme_dark') : getIcon('theme_light');
}

// ── STYLE TOGGLE (ICONS/EMOJIS) ───────────────────────────
/**
 * Initializes the header style toggle button to dynamically switch
 * between native emojis and custom SVG icons across the entire app
 * without a page reload.
 */
function initStyleToggle() {
  const btn = document.getElementById('styleToggleBtn');
  if (btn) {
    btn.addEventListener('click', () => {
      const currentIdx = window.AVAILABLE_PACKS.indexOf(window.ACTIVE_PACK);
      const nextIdx = (currentIdx + 1) % window.AVAILABLE_PACKS.length;
      window.ACTIVE_PACK = window.AVAILABLE_PACKS[nextIdx];
      localStorage.setItem('activeIconPack', window.ACTIVE_PACK);
      
      // Re-inject all static UI icons
      injectUIIcons();
      
      // Re-render dynamic active views based on visible screens
      if (typeof renderLbUserChip === 'function') renderLbUserChip();
      
      if (screens.intro && screens.intro.classList.contains('screen--active')) {
        renderIntroScreen();
      }
      if (screens.game && screens.game.classList.contains('screen--active')) {
        renderCategoryTabs();
        renderCategoryBanner();
      }
      if (screens.results && screens.results.classList.contains('screen--active')) {
        renderResults();
      }
      
      // If leaderboard is open, refresh it safely
      if (screens.leaderboard && screens.leaderboard.classList.contains('screen--active')) {
        const pastPanel = document.getElementById('lbPastPanel');
        if (pastPanel && !pastPanel.classList.contains('hidden')) {
           // Reload past panel to rebuild medals
           openPastLeaderboards();
        } else {
           loadLeaderboardData(currentLbTab);
        }
      }
      
      // Save flow dynamic elements
      const saveDoneIcon = document.getElementById('saveDoneIcon');
      if (saveDoneIcon && saveDoneIcon.innerHTML) {
         // It only has content if showSaveDone ran
         const isSuccess = saveDoneIcon.innerHTML.includes('celebration') || saveDoneIcon.innerHTML.includes('🎉');
         saveDoneIcon.innerHTML = isSuccess ? getIcon('celebration') : getIcon('clipboard');
      }
    });
  }
}

// ── SPECIAL EDITIONS ──────────────────────────────────────
// Each block below is kept as a reusable template for future special events.
// To add a new edition: define a date constant, a detection helper, add a
// body class in init(), and add matching CSS in css/style.css scoped to that class.

// ── 100-Day Edition ──────────────────────────────────────
// Active on: 2026-07-04.
// Format: all 14 categories, 1 question each (instead of the standard 3 × 3).
const EDITION_100DAY_DATE = '2026-07-04';

function isEdition100Day() {
  // ?edition100day=1 in the URL forces activation for local preview
  if (window.location.search.includes('edition100day=1')) return true;
  return getTodayKey() === EDITION_100DAY_DATE;
}

/** True when the URL forces the edition on a day other than its own. Nothing is saved then. */
function isEditionPreview() {
  return window.location.search.includes('edition100day=1') && getTodayKey() !== EDITION_100DAY_DATE;
}

// ── World Cup Skin ────────────────────────────────────────
// Active from: 2026-07-13 → 2026-07-20 (inclusive; one day after the WC final).
// Visual overlay only — no gameplay or question changes.
const WC_START_DATE = '2026-07-13';
const WC_END_DATE   = '2026-07-20';
const WC_ICON       = 'assets/favicon-worldcup.png';

function isWorldCup() {
  // ?worldcup=1 in the URL forces activation for local preview
  if (window.location.search.includes('worldcup=1')) return true;
  const today = getTodayKey();
  return today >= WC_START_DATE && today <= WC_END_DATE;
}

// ── STATE ─────────────────────────────────────────────────
const state = {
  todayData:  null,   // { date, categories: [...] } loaded from questions/YYYY-MM-DD.json
  todayKey:   '',     // 'YYYY-MM-DD'
  catIndex:   0,      // current category index (0-based)
  qIndex:     0,      // current question index within the category
  answers:    [],     // [[true, false, true], …] — one array per category
  isFinished: false,
  // Dimensions set in init() from today's data
  totalCats:  3,      // number of categories today
  qPerCat:    3,      // questions per category
  totalQ:     9,      // totalCats × qPerCat
};

// ── DOM REFS ──────────────────────────────────────────────
// $ is called at evaluation time; 'defer' on the <script> tag guarantees the DOM is ready.
const $ = id => document.getElementById(id);

const screens = {
  loading:     $('screenLoading'),
  intro:       $('screenIntro'),
  game:        $('screenGame'),
  results:     $('screenResults'),
  leaderboard: $('screenLeaderboard'),
  saveScore:   $('screenSaveScore'),
};

// ── UTILITIES ─────────────────────────────────────────────
function getTodayKey() {
  // All users share the same "today" regardless of local timezone
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = type => parts.find(p => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function formatDateLabel(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove('screen--active'));
  screens[name].classList.add('screen--active');
}

function goHome() {
  if (!state.todayData) return; // still loading, or the questions failed to load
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
  t.textContent       = msg;
  t.style.background  = isError ? 'rgba(239,68,68,0.2)'  : 'rgba(34,197,94,0.2)';
  t.style.borderColor = isError ? 'rgba(239,68,68,0.5)'  : 'rgba(34,197,94,0.5)';
  t.style.color       = isError ? '#f87171'               : '#4ade80';
  t.classList.add('toast--show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('toast--show'), TOAST_DURATION_MS);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── LOCAL STORAGE ─────────────────────────────────────────
const LS_PREFIX          = 'quizle_';
const LS_ANSWERS_KEY     = key => `${LS_PREFIX}answers_${key}`;
const LS_FINISHED_KEY    = key => `${LS_PREFIX}finished_${key}`;
const LS_STREAK_KEY      = 'quizle_streak';
const LS_STREAK_LAST     = 'quizle_streak_last';
const LS_USER_KEY        = 'quizle_user';
const LS_SAVED_KEY       = key => `${LS_PREFIX}saved_${key}`;
const LS_CROSSDEVICE_KEY = key => `${LS_PREFIX}crossdevice_${key}`;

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
  if (isEditionPreview()) return;

  // Kept for signed-in players too, so the badge stays right if Supabase is unreachable
  const lastKey  = localStorage.getItem(LS_STREAK_LAST);
  let   streak   = parseInt(localStorage.getItem(LS_STREAK_KEY) || '0', 10);
  const todayKey = state.todayKey;

  if (!lastKey) {
    streak = 1;
  } else {
    const [ly, lm, ld] = lastKey.split('-').map(Number);
    const [ty, tm, td] = todayKey.split('-').map(Number);
    const diff = (Date.UTC(ty, tm - 1, td) - Date.UTC(ly, lm - 1, ld)) / MS_PER_DAY;
    if      (diff === 1) streak += 1;
    else if (diff  > 1) streak  = 1;
    // diff === 0: same day — keep streak unchanged
  }
  localStorage.setItem(LS_STREAK_KEY, String(streak));
  localStorage.setItem(LS_STREAK_LAST, todayKey);
  renderStreak();

  const user = getSavedUser();
  if (user) updateStreakInSupabase(user); // async, fire-and-forget
}

/** The stored streak, or 0 once a whole day has been missed. */
function getStreak() {
  const { streak, streak_last } = supabaseStreak ?? {
    streak:      parseInt(localStorage.getItem(LS_STREAK_KEY) || '0', 10),
    streak_last: localStorage.getItem(LS_STREAK_LAST),
  };
  const yesterday = addDaysToDateStr(getTodayKey(), -1);
  return streak_last && streak_last >= yesterday ? streak : 0;
}

async function fetchUserStreak(user) {
  try {
    const { data, error } = await (await getSupabase())
      .from('users')
      .select('streak, streak_last')
      .eq('id', user.id)
      .single();
    if (error) throw error;
    supabaseStreak = { streak: data.streak ?? 0, streak_last: data.streak_last };
    // Mirror the authoritative DB value locally to prevent a streak counter
    // flicker on the next page load.
    localStorage.setItem(LS_STREAK_KEY, String(supabaseStreak.streak));
    if (data.streak_last) localStorage.setItem(LS_STREAK_LAST, data.streak_last);
    renderStreak();
  } catch (e) {
    console.error('Failed to fetch streak from Supabase:', e);
  }
}

async function updateStreakInSupabase(user) {
  try {
    const { data, error } = await (await getSupabase())
      .from('users')
      .select('streak, streak_last')
      .eq('id', user.id)
      .single();
    if (error) throw error;

    const todayKey = state.todayKey;
    let   streak   = data.streak ?? 0;
    const lastKey  = data.streak_last;

    if (!lastKey) {
      // No previous date recorded — reset to 1 to avoid inflating an unknown gap
      streak = 1;
    } else {
      const [ly, lm, ld] = lastKey.split('-').map(Number);
      const [ty, tm, td] = todayKey.split('-').map(Number);
      const diff = (Date.UTC(ty, tm - 1, td) - Date.UTC(ly, lm - 1, ld)) / MS_PER_DAY;
      if      (diff === 1) streak += 1;
      else if (diff  > 1) streak  = 1;
      else if (diff === 0) {
        // Same day — update local cache but skip the DB write
        supabaseStreak = { streak, streak_last: lastKey };
        renderStreak();
        return;
      }
    }

    const { error: updateError } = await (await getSupabase())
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
  chip.innerHTML = user
    ? `<span class="lb-chip"><span class="icon-slot">${getIcon('user')}</span> <strong>${escapeHtml(user.username)}</strong></span>`
    : '';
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
  return getMondayOfDateStr(getTodayKey());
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
  } catch (e) {
    showLbState('empty', supabaseErrorMessage(e, 'Failed to load leaderboard. Try again.'));
  }
}

async function loadDailyLeaderboard(currentUser) {
  const today = getTodayKey();
  const { data, error } = await (await getSupabase())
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
  const { data, error } = await (await getSupabase())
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
  const medals = [
    `<span class="icon-slot">${getIcon('medal_gold')}</span>`,
    `<span class="icon-slot">${getIcon('medal_silver')}</span>`,
    `<span class="icon-slot">${getIcon('medal_bronze')}</span>`
  ];
  const list   = $('lbList');
  list.innerHTML = '';

  let currentRank = 1;
  let prevScore   = null;

  rows.forEach((row, i) => {
    if (prevScore !== null && row[scoreKey] < prevScore) currentRank = i + 1;
    prevScore = row[scoreKey];

    const isMe     = row.id === currentUserId;
    const li       = document.createElement('li');
    li.className   = `lb-row${isMe ? ' lb-row--me' : ''}`;
    const rankStr  = currentRank <= 3 ? medals[currentRank - 1] : `#${currentRank}`;
    const maxScore = state.totalQ;
    const scoreStr = scoreKey === 'score'
      ? `${row[scoreKey]}/${maxScore}`
      : `${row[scoreKey]} pts`;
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
  const day  = date.getUTCDay(); // 0 = Sunday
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
  const weeks  = [];
  let monday   = firstMonday;
  let weekNum  = 1;
  while (monday < currentMondayStr) { // current week is excluded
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
    const { data: firstRow, error: firstErr } = await (await getSupabase())
      .from('scores')
      .select('played_at')
      .order('played_at', { ascending: true })
      .limit(1)
      .single();
    if (firstErr) throw firstErr;

    const currentMonday = getThisMonday();
    const pastWeeks     = computePastWeeks(firstRow.played_at, currentMonday);

    if (!pastWeeks.length) {
      body.innerHTML = '<p class="lb-empty-msg">No past weeks yet.</p>';
      return;
    }

    // Fetch all scores for every past week in one query to determine winners
    const firstMonday = pastWeeks[0].monday;
    const lastSunday  = pastWeeks[pastWeeks.length - 1].sunday;
    const { data: allScores, error: scoresErr } = await (await getSupabase())
      .from('scores')
      .select('user_id, score, played_at, users(id, username)')
      .gte('played_at', firstMonday)
      .lte('played_at', lastSunday);
    if (scoresErr) throw scoresErr;

    // Compute the winner(s) for each past week
    const weekWinners = new Map(); // weekNum → string[]
    for (const week of pastWeeks) {
      const weekScores = (allScores || []).filter(r =>
        r.played_at >= week.monday && r.played_at <= week.sunday && r.users
      );
      const totals = new Map();
      for (const r of weekScores) {
        totals.set(r.user_id, {
          username: r.users.username,
          total: (totals.get(r.user_id)?.total ?? 0) + r.score,
        });
      }
      if (totals.size) {
        const sorted   = [...totals.values()].sort((a, b) => b.total - a.total);
        const topScore = sorted[0].total;
        const winners  = sorted.filter(u => u.total === topScore).map(u => u.username);
        weekWinners.set(week.weekNum, winners);
      }
    }

    renderPastWeekList(pastWeeks, body, weekWinners);
  } catch (e) {
    body.innerHTML = `<p class="lb-empty-msg">${supabaseErrorMessage(e, 'Failed to load. Try again.')}</p>`;
  }
}

function renderPastWeekList(pastWeeks, body, weekWinners = new Map()) {
  pastPanelView = 'list';
  $('lbPastTitle').textContent = 'Past Leaderboards';

  const container = document.createElement('div');
  container.className = 'lb-week-list';

  // Render most-recent week first
  [...pastWeeks].reverse().forEach(week => {
    const btn     = document.createElement('button');
    btn.className = 'lb-week-item';
    const winners = weekWinners.get(week.weekNum); // string[] | undefined
    const winnerChips = winners && winners.length
      ? winners.slice().sort((a, b) => a.length - b.length).map(name =>
          `<span class="lb-week-winner"><span class="icon-slot">${getIcon('trophy')}</span> <strong>${escapeHtml(name)}</strong></span>`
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

  // Stash references for the back-navigation handler
  $('lbPastBackBtn')._pastWeeks   = pastWeeks;
  $('lbPastBackBtn')._weekWinners = weekWinners;

  try {
    const { data, error } = await (await getSupabase())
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

    const medals = [
      `<span class="icon-slot">${getIcon('medal_gold')}</span>`,
      `<span class="icon-slot">${getIcon('medal_silver')}</span>`,
      `<span class="icon-slot">${getIcon('medal_bronze')}</span>`
    ];
    const ol     = document.createElement('ol');
    ol.className = 'lb-list';

    let currentRank = 1, prevScore = null;
    rows.forEach((row, i) => {
      if (prevScore !== null && row.total < prevScore) currentRank = i + 1;
      prevScore = row.total;
      const isMe = currentUser && row.id === currentUser.id;
      const li   = document.createElement('li');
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
  } catch (e) {
    body.innerHTML = `<p class="lb-empty-msg">${supabaseErrorMessage(e, 'Failed to load. Try again.')}</p>`;
  }
}

function onPastBackBtn() {
  if (pastPanelView === 'week') {
    const pastWeeks   = $('lbPastBackBtn')._pastWeeks;
    const weekWinners = $('lbPastBackBtn')._weekWinners || new Map();
    renderPastWeekList(pastWeeks, $('lbPastBody'), weekWinners);
  } else {
    $('lbPastPanel').classList.add('hidden');
    $('lbMainView').classList.remove('hidden');
  }
}

// ── SAVE FLOW ─────────────────────────────────────────────
let saveFlowSelectedUser = null;

async function hashPIN(pin) {
  const msgBuffer  = new TextEncoder().encode(pin);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray  = Array.from(new Uint8Array(hashBuffer));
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

const PREVIEW_NO_SAVE_MSG = 'Preview mode: scores are not saved.';

async function openSaveFlow() {
  if (isEditionPreview()) {
    showToast(PREVIEW_NO_SAVE_MSG, true);
    return;
  }
  showScreen('saveScore');
  // Block re-saving once a score is already locked in for today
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
  } catch (e) {
    showToast(supabaseErrorMessage(e, 'Failed to load users. Try again.'), true);
    showScreen('results');
  }
}

async function fetchActiveUsers() {
  const cutoffStr = addDaysToDateStr(getTodayKey(), -ACTIVE_USER_DAYS);
  const { data, error } = await (await getSupabase())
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
    const btn      = document.createElement('button');
    btn.className  = 'save-user-item';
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
  const pin   = getPinValue(['pinD1', 'pinD2', 'pinD3', 'pinD4']);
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
    const { data, error } = await (await getSupabase())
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
  } catch (e) {
    showToast(supabaseErrorMessage(e, 'Something went wrong. Try again.'), true);
  } finally {
    btn.disabled = false; btn.textContent = 'Confirm';
  }
}

async function onRegisterSubmit() {
  const usernameRaw    = $('regUsername').value.trim();
  const pin            = getPinValue(['regPinD1', 'regPinD2', 'regPinD3', 'regPinD4']);
  const pinConfirm     = getPinValue(['regConD1', 'regConD2', 'regConD3', 'regConD4']);
  const errEl          = $('regError');
  errEl.classList.add('hidden');
  const fail = msg => { errEl.textContent = msg; errEl.classList.remove('hidden'); };
  if (!usernameRaw)         return fail('Please enter a username.');
  if (!/^\d{4}$/.test(pin)) return fail('PIN must be exactly 4 digits.');
  if (pin !== pinConfirm)   return fail("PINs don't match.");
  const usernameNormalized = usernameRaw.toLowerCase();
  const btn = $('regSubmitBtn');
  btn.disabled = true; btn.textContent = 'Creating…';
  try {
    const { data: existing } = await (await getSupabase())
      .from('users').select('id').eq('username_normalized', usernameNormalized).maybeSingle();
    if (existing) return fail('Username already taken.');
    const pin_hash = await hashPIN(pin);
    const { data: newUser, error } = await (await getSupabase())
      .from('users')
      .insert({ username: usernameRaw, username_normalized: usernameNormalized, pin_hash, created_at: new Date().toISOString() })
      .select('id, username').single();
    if (error) throw error;
    saveUser(newUser);
    await trySaveScore(newUser);
  } catch (e) {
    if ($('regError').classList.contains('hidden')) showToast(supabaseErrorMessage(e, 'Registration failed. Try again.'), true);
  } finally {
    btn.disabled = false; btn.textContent = 'Create & Save Score';
  }
}

async function trySaveScore(user) {
  if (isEditionPreview()) {
    showToast(PREVIEW_NO_SAVE_MSG, true);
    showScreen('results');
    return;
  }
  showSavePanel('Loading');
  // The day the answers belong to, even if midnight has passed since the page loaded
  const today = state.todayKey;
  try {
    const { data: existing } = await (await getSupabase())
      .from('scores').select('id, score').eq('user_id', user.id).eq('played_at', today).maybeSingle();
    if (existing) {
      // Score already exists — sync the DB value locally so the results screen
      // shows the real score, not whatever was scored in a re-play on this device.
      const syncedAnswers = buildAnswersFromScore(existing.score);
      state.answers = syncedAnswers;
      localStorage.setItem(LS_SAVED_KEY(today), '1');
      localStorage.setItem(LS_CROSSDEVICE_KEY(today), '1');
      localStorage.setItem(LS_ANSWERS_KEY(today), JSON.stringify(syncedAnswers));
      showSaveDone(false, user, 0);
      return;
    }
    const totalCorrect = state.answers.reduce((s, arr) => s + arr.filter(Boolean).length, 0);
    const { error } = await (await getSupabase())
      .from('scores').insert({ user_id: user.id, score: totalCorrect, played_at: today });
    if (error) throw error;
    localStorage.setItem(LS_SAVED_KEY(today), '1');
    await updateStreakInSupabase(user); // sync streak now that the user is confirmed logged in
    showSaveDone(true, user, totalCorrect);
  } catch (e) {
    showToast(supabaseErrorMessage(e, 'Could not save score. Try again.'), true);
    showScreen('results');
  }
}

function showSaveDone(success, user, score) {
  $('saveDoneIcon').innerHTML = success ? getIcon('celebration') : getIcon('clipboard');
  $('saveDoneIcon').classList.add('icon-slot');
  const nameHtml = user.username ? `, <strong>${escapeHtml(user.username)}</strong>` : '';
  $('saveDoneMsg').innerHTML = success
    ? `Score saved! <strong>${escapeHtml(user.username)}</strong> scored <strong>${score}/${state.totalQ}</strong> today.`
    : `You've already saved a score today${nameHtml}.`;
  renderLbUserChip();
  showSavePanel('Done');
}

// ── EMOJI RESULT ──────────────────────────────────────────
function buildEmojiText() {
  const { todayData, answers, todayKey } = state;
  const dateLabel = formatDateLabel(todayKey);
  let correct = 0;
  const header = isEdition100Day()
    ? `🎉 Quizle · 100 Day Edition – ${dateLabel}`
    : `🧩 Quizle – ${dateLabel}`;
  let lines = [header, ''];

  if (localStorage.getItem(LS_CROSSDEVICE_KEY(todayKey))) {
    // Score was saved from another device — per-question data unavailable
    if (isEdition100Day()) {
      const items = [];
      todayData.categories.forEach(cat => items.push(`${cat.emoji}⬛`));
      const chunkSize = 3;
      for (let i = 0; i < items.length; i += chunkSize) {
        lines.push(items.slice(i, i + chunkSize).join('  '));
      }
      lines.push('');
    } else {
      todayData.categories.forEach(cat => lines.push(`${cat.emoji} ${cat.name}`));
      lines.push('');
    }
    todayData.categories.forEach((cat, ci) => {
      correct += (answers[ci] || []).filter(Boolean).length;
    });
    lines.push(`Score: ${correct}/${state.totalQ}`);
    lines.push('📱 Played on another device');
  } else {
    if (isEdition100Day()) {
      const items = [];
      todayData.categories.forEach((cat, ci) => {
        const catCorrect  = (answers[ci] || []).filter(Boolean).length;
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
      const hit       = isWorldCup() ? '⚽' : '🟩';
      const miss      = isWorldCup() ? '🧤' : '🟥';
      let hatTricks   = 0;
      todayData.categories.forEach((cat, ci) => {
        const catAnswers = answers[ci] || [];
        const row        = catAnswers.map(a => a ? hit : miss).join('');
        const catCorrect = catAnswers.filter(Boolean).length;
        correct   += catCorrect;
        if (catCorrect === state.qPerCat) hatTricks++;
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

// ── RENDER FUNCTIONS ──────────────────────────────────────
function renderStreak() {
  $('streakCount').textContent = getStreak();
}

function renderHeader() {
  $('dateBadge').textContent = formatDateLabel(state.todayKey);
  renderStreak();
}

function renderIntroScreen() {
  const subLabel = $('introSubLabel');
  if (subLabel && isEdition100Day()) {
    subLabel.textContent = `${state.totalCats} categories · 1 question each · 1 special day`;
  }

  const preview = $('introCategoryPreview');
  preview.innerHTML = '';
  state.todayData.categories.forEach(cat => {
    const pill = document.createElement('div');
    pill.className = 'intro-cat-pill';
    pill.innerHTML = `<span class="icon-slot">${getCategoryIcon(cat.name)}</span><span>${escapeHtml(cat.name)}</span>`;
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
    if (ci  < state.catIndex)  tab.classList.add('tab--done');

    const catAnswers = state.answers[ci] || [];
    const dotsHtml   = Array.from({ length: state.qPerCat }, (_, qi) => {
      let cls = 'tab-dot dot--pending';
      if (qi < catAnswers.length)
        cls = catAnswers[qi] ? 'tab-dot dot--correct' : 'tab-dot dot--wrong';
      return `<div class="${cls}"></div>`;
    }).join('');

    tab.innerHTML = `
      <span class="tab-emoji icon-slot">${getCategoryIcon(cat.name)}</span>
      <span class="tab-label">${escapeHtml(cat.name)}</span>
      <div class="tab-dots">${dotsHtml}</div>`;
    tabsEl.appendChild(tab);
  });

  // On the 100-Day Edition (14 tabs) scroll the active one into view
  if (isEdition100Day()) {
    const activeTab = tabsEl.querySelector('.tab--active');
    if (activeTab) activeTab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
}

function renderCategoryBanner() {
  const cat = state.todayData.categories[state.catIndex];
  $('catEmoji').innerHTML  = getCategoryIcon(cat.name);
  $('catEmoji').classList.add('icon-slot');
  $('catName').textContent   = cat.name;
  $('catQCount').textContent = `Question ${state.qIndex + 1} of ${state.qPerCat}`;
}

function renderProgress() {
  const total = state.totalQ;
  const done  = state.answers.reduce((s, arr) => s + arr.length, 0);
  $('progressFill').style.width  = `${(done / total) * 100}%`;
  $('progressLabel').textContent = `${done} / ${total}`;
}

function renderQuestion() {
  const cat     = state.todayData.categories[state.catIndex];
  const q       = cat.questions[state.qIndex];
  const letters = ['A', 'B', 'C', 'D'];

  $('questionNumber').textContent = `Category ${state.catIndex + 1} · Question ${state.qIndex + 1}`;
  $('questionText').textContent   = q.q;
  $('catQCount').textContent      = `Question ${state.qIndex + 1} of ${state.qPerCat}`;

  const grid = $('optionsGrid');
  grid.innerHTML = '';
  q.options.forEach((opt, i) => {
    const btn     = document.createElement('button');
    btn.className = 'option-btn';
    btn.id        = `opt_${i}`;
    btn.innerHTML = `<span class="option-letter">${letters[i]}</span><span class="option-text">${escapeHtml(opt)}</span>`;
    btn.addEventListener('click', () => onOptionClick(i, q.answer, btn));
    grid.appendChild(btn);
  });

  $('questionCard').style.opacity = '1';
}

function onOptionClick(selectedIdx, correctIdx, clickedBtn) {
  // Lock all options immediately to prevent double-answers
  document.querySelectorAll('.option-btn').forEach(b => { b.disabled = true; });

  const isCorrect = selectedIdx === correctIdx;
  clickedBtn.classList.add(isCorrect ? 'option--correct' : 'option--wrong');

  if (!isCorrect) {
    const correctBtn = $(`opt_${correctIdx}`);
    if (correctBtn) correctBtn.classList.add('option--reveal-correct');
  }

  if (!state.answers[state.catIndex]) state.answers[state.catIndex] = [];
  state.answers[state.catIndex].push(isCorrect);

  renderCategoryTabs();
  renderProgress();
  saveProgress();

  // Auto-advance after a brief pause so the user can see the result
  setTimeout(onNext, AUTO_ADVANCE_MS);
}

function onNext() {
  const isLastQ   = state.qIndex   === state.qPerCat  - 1;
  const isLastCat = state.catIndex === state.totalCats - 1;

  if (isLastQ && isLastCat) {
    state.isFinished = true;
    saveProgress();
    renderResults();
    showScreen('results');
    return;
  }

  if (isLastQ) {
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
  let totalCorrect  = 0;
  const catResults  = todayData.categories.map((cat, ci) => {
    const catAnswers = answers[ci] || [];
    const cc         = catAnswers.filter(Boolean).length;
    totalCorrect += cc;
    return { cat, catAnswers, cc };
  });

  // 100-Day Edition results banner
  const edition100dayResultsBanner = $('edition100dayResultsBanner');
  if (edition100dayResultsBanner)
    edition100dayResultsBanner.classList.toggle('hidden', !isEdition100Day());

  // Trophy icon — World Cup skin uses football-themed symbols
  const pct = totalCorrect / state.totalQ;
  if (isWorldCup()) {
    $('resultsTrophy').textContent = pct === 1 ? '🏆' : pct >= 0.7 ? '⚽' : pct >= 0.4 ? '🌍' : '🥅';
  } else {
    $('resultsTrophy').textContent = pct === 1 ? '◆'  : pct >= 0.7 ? '◈'  : pct >= 0.4 ? '◇'  : '○';
  }
  $('resultsScore').textContent = `${totalCorrect} / ${state.totalQ}`;

  const catEl = $('resultsCategories');
  catEl.innerHTML = '';

  if (crossDevice) {
    todayData.categories.forEach(cat => {
      const row = document.createElement('div');
      row.className = 'result-category-row';
      row.innerHTML = `
        <span class="result-cat-emoji icon-slot">${getCategoryIcon(cat.name)}</span>
        <span class="result-cat-name">${escapeHtml(cat.name)}</span>
        <div class="result-cat-dots"></div>
        <span class="result-cat-score">—</span>`;
      catEl.appendChild(row);
    });
    const note = document.createElement('p');
    note.className   = 'cross-device-note';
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
        <span class="result-cat-emoji icon-slot">${getCategoryIcon(cat.name)}</span>
        <span class="result-cat-name">${escapeHtml(cat.name)}</span>
        <div class="result-cat-dots">${dotsHtml}</div>
        <span class="result-cat-score">${cc}/${state.qPerCat}</span>`;
      catEl.appendChild(row);
    });
  }

  // Hide the share button when score came from another device (no per-question data)
  $('btnCopyShare').classList.toggle('hidden', crossDevice);

  // Reveal the leaderboard button now that the quiz is complete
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
      // Other errors fall through to clipboard
    }
  }
  // Clipboard API (desktop / unsupported browsers)
  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied to clipboard! 🎉');
  } catch {
    // document.execCommand is deprecated; kept as a last-resort fallback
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
 * Reconstructs an answers array from just the stored total score.
 * Per-question data is not saved in the DB, so correct answers are
 * distributed left-to-right across categories (fills from the front).
 * Example: score=7 with 3 cats × 3 q → [[T,T,T],[T,T,T],[T,F,F]]
 */
function buildAnswersFromScore(score) {
  const cats  = state.totalCats || 3;
  const qpc   = state.qPerCat  || 3;
  const total = Math.max(0, Math.min(cats * qpc, score || 0));
  const answers = [];
  let remaining = total;
  for (let ci = 0; ci < cats; ci++) {
    const catCorrect = Math.min(qpc, remaining);
    remaining -= catCorrect;
    const row = [];
    for (let qi = 0; qi < qpc; qi++) row.push(qi < catCorrect);
    answers.push(row);
  }
  return answers;
}

/**
 * Injects UI icons into all static icon slots in the DOM.
 * This is called on load and whenever the style toggle is clicked.
 */
function injectUIIcons() {
  const map = {
    'uiStreakIcon': getIcon('streak'),
    'themeIcon': document.body.classList.contains('dark') ? getIcon('theme_dark') : getIcon('theme_light'),
    'styleIcon': getIcon('sparkles'),
    'leaderboardBtn': getIcon('trophy'),
    'uiCelebration1': getIcon('celebration'),
    'uiCelebration2': getIcon('celebration'),
    'uiTrophy1': getIcon('trophy'),
    'uiTrophy2': getIcon('trophy'),
    'uiUser1': getIcon('user'),
    'uiTrophy3': getIcon('trophy'),
    'uiPlayIcon': getIcon('play'),
    'uiShareIcon': getIcon('share'),
    'iconSparkle': getIcon('sparkle'),
    'iconBackLb': getIcon('back'),
    'iconBackLbPast': getIcon('back'),
    'iconBackSave': getIcon('back'),
    'iconBackPin': getIcon('back'),
    'iconBackReg': getIcon('back'),
    'iconBackSaveDone': getIcon('back'),
  };
  for (const [id, svg] of Object.entries(map)) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = svg;
  }
}

// ── INIT ──────────────────────────────────────────────────
async function init() {
  initStyleToggle();
  injectUIIcons();
  // Check for a new app version to bypass stubborn PWA caches.
  // Cache-busted with a timestamp so CDNs never serve a stale response.
  try {
    const verRes = await fetch(`version.json?t=${Date.now()}`);
    if (verRes.ok) {
      const verData = await verRes.json();
      if (verData.version) {
        const cachedVersion = localStorage.getItem('quizle_version');
        if (!cachedVersion) {
          localStorage.setItem('quizle_version', verData.version);
        } else if (verData.version !== cachedVersion) {
          localStorage.setItem('quizle_version', verData.version);
          console.log('New version detected. Force reloading…');
          window.location.reload();
          return;
        }
      }
    }
  } catch {
    // Silently ignore if offline
  }

  // ?reset=1 clears all local quiz progress and redirects cleanly
  if (window.location.search.includes('reset=1')) {
    localStorage.clear();
    const url = new URL(window.location.href);
    url.searchParams.delete('reset');
    window.location.href = url.toString();
    return;
  }

  initTheme();

  // Non-blocking: fetch Supabase streak for logged-in users
  const savedUser = getSavedUser();
  if (savedUser) fetchUserStreak(savedUser);

  await loadQuiz();
}

function showLoadingState(failed) {
  $('loadingSpinner').classList.toggle('hidden', failed);
  $('loadingRetryBtn').classList.toggle('hidden', !failed);
  $('loadingText').textContent = failed
    ? "Couldn't load today's quiz. Check your connection and try again."
    : 'Loading today\'s quiz…';
}

/** Loads the day's questions and opens the right screen. Safe to call again after a failure. */
async function loadQuiz() {
  showLoadingState(false);
  state.todayKey = getTodayKey();
  renderHeader();
  const savedUser = getSavedUser();

  // Fetch today's questions from the per-day static file
  let data;
  const dateKey = isEdition100Day() ? EDITION_100DAY_DATE : state.todayKey;
  try {
    const res = await fetch(`${QUESTIONS_DIR}/${dateKey}.json?t=${Date.now()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch {
    showLoadingState(true);
    return;
  }

  state.todayData = data; // { date, categories: [...] }

  // ── 100-Day Edition ──────────────────────────────────────
  // Template: activate the visual/UI layer when the target date matches.
  // The questions live in questions/2026-07-04.json; only the body class, badge,
  // and banner are controlled here. Gameplay dimensions are set below.
  if (isEdition100Day()) {
    state.todayKey = EDITION_100DAY_DATE;
    document.body.classList.add('edition-100day');
    const badge  = $('edition100dayBadge');
    const banner = $('edition100dayBanner');
    if (badge)  badge.classList.remove('hidden');
    if (banner) banner.classList.remove('hidden');
  }

  // ── World Cup Skin ────────────────────────────────────────
  // Template: visual overlay — gradient background, WC emoji in share text,
  // themed trophy icons. No question or gameplay changes.
  if (isWorldCup()) {
    document.body.classList.add('world-cup');

    // Swap favicon and apple-touch-icon to the WC version
    document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')
      .forEach(el => { el.href = WC_ICON; });

    // Update PWA manifest icon paths so installed-app icons refresh
    const manifestLink = document.querySelector('link[rel="manifest"]');
    if (manifestLink) {
      fetch(manifestLink.href)
        .then(r => r.json())
        .then(manifest => {
          manifest.icons = manifest.icons.map(ic => ({ ...ic, src: WC_ICON }));
          const blob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
          manifestLink.href = URL.createObjectURL(blob);
        })
        .catch(() => {}); // non-critical — silently ignore if manifest is unavailable
    }

    const lbBtn = $('leaderboardBtn');
    if (lbBtn) lbBtn.textContent = '⚽';
  }

  // Set game dimensions from today's data
  state.totalCats = state.todayData.categories.length;
  state.qPerCat   = state.todayData.categories[0].questions.length;
  state.totalQ    = state.totalCats * state.qPerCat;

  // Initialise answers structure (one empty array per category)
  state.answers = Array.from({ length: state.totalCats }, () => []);

  // Already played on this device today — jump straight to results
  if (hasPlayedToday()) {
    loadProgress();
    renderResults();
    showScreen('results');
    return;
  }

  // Multi-device check: if the user is logged in but hasn't finished locally,
  // see if they already saved a score from another device. If so, skip the quiz
  // and show the results screen with the leaderboard button visible.
  if (savedUser) {
    try {
      const { data: existingScore } = await (await getSupabase())
        .from('scores')
        .select('score, played_at')
        .eq('user_id', savedUser.id)
        .eq('played_at', state.todayKey)
        .maybeSingle();

      if (existingScore) {
        localStorage.setItem(LS_FINISHED_KEY(state.todayKey), '1');
        localStorage.setItem(LS_SAVED_KEY(state.todayKey), '1');
        localStorage.setItem(LS_CROSSDEVICE_KEY(state.todayKey), '1');
        state.answers = buildAnswersFromScore(existingScore.score);
        // Persist so subsequent loads skip this network check
        localStorage.setItem(LS_ANSWERS_KEY(state.todayKey), JSON.stringify(state.answers));
        state.isFinished = true;
        renderResults();
        showScreen('results');
        return;
      }
    } catch (e) {
      // Network / Supabase error — continue to normal intro flow
      console.warn('Multi-device score check failed, continuing normally:', e);
    }
  }

  // Load partial progress if the page was refreshed mid-game
  loadProgress();

  // Restore position from partial progress
  if (state.answers.some(arr => arr.length > 0)) {
    for (let ci = 0; ci < state.totalCats; ci++) {
      if ((state.answers[ci] || []).length < state.qPerCat) {
        state.catIndex = ci;
        state.qIndex   = state.answers[ci]?.length || 0;
        break;
      }
    }
  }

  renderIntroScreen();
  showScreen('intro');
}

// ── EVENT BINDINGS ────────────────────────────────────────
document.querySelector('.logo-text').addEventListener('click', goHome);

$('btnStartQuiz').addEventListener('click', () => {
  showScreen('game');
  renderCategoryTabs();
  renderCategoryBanner();
  renderProgress();
  renderQuestion();
});

$('loadingRetryBtn').addEventListener('click', loadQuiz);

$('btnCopyShare').addEventListener('click', () => shareResults(buildEmojiText()));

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
  clearPinInputs(['regPinD1', 'regPinD2', 'regPinD3', 'regPinD4']);
  clearPinInputs(['regConD1', 'regConD2', 'regConD3', 'regConD4']);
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

// PIN auto-advance setup
setupPinInputs(['pinD1',    'pinD2',    'pinD3',    'pinD4']);
setupPinInputs(['regPinD1', 'regPinD2', 'regPinD3', 'regPinD4']);
setupPinInputs(['regConD1', 'regConD2', 'regConD3', 'regConD4']);

init();
