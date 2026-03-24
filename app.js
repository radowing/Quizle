/* =========================================================
   QUIZLE – app.js
   Wordle-style daily quiz game logic
   ========================================================= */

'use strict';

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

// ── STATE ────────────────────────────────────────────────
const state = {
  days: [],          // Loaded from questions.json
  todayData: null,   // { categories: [...] } for today
  todayKey: '',      // 'YYYY-MM-DD'
  catIndex: 0,       // 0, 1, 2  (current category)
  qIndex: 0,         // 0, 1, 2  (current question within category)
  answers: [],       // [[true, false, true], [true, true, false], [...]]
  answeredCount: 0,  // total answered so far
  isFinished: false,
};

// ── DOM REFS ─────────────────────────────────────────────
const $ = id => document.getElementById(id);

const screens = {
  loading: $('screenLoading'),
  alreadyPlayed: $('screenAlreadyPlayed'),
  intro: $('screenIntro'),
  game: $('screenGame'),
  results: $('screenResults'),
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
  // Epoch days for a deterministic, timezone-safe index
  const msPerDay = 86_400_000;
  const epoch = Date.UTC(y, m - 1, d);
  return Math.floor(epoch / msPerDay) % totalDays;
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
  return parseInt(localStorage.getItem(LS_STREAK_KEY) || '0', 10);
}

// ── EMOJI RESULT ─────────────────────────────────────────
function buildEmojiText() {
  const { todayData, answers, todayKey } = state;
  const dateLabel = formatDateLabel(todayKey);
  let total = 0, correct = 0;
  let lines = [`🧩 Quizle – ${dateLabel}`, ''];

  todayData.categories.forEach((cat, ci) => {
    const row = (answers[ci] || []).map(a => a ? '🟩' : '🟥').join('');
    const catCorrect = (answers[ci] || []).filter(Boolean).length;
    correct += catCorrect; total += (answers[ci] || []).length;
    lines.push(`${cat.emoji} ${cat.name}`);
    lines.push(`${row}`);
    lines.push('');
  });

  lines.push(`Score: ${correct}/9`);
  lines.push('Play at quizle-rho.vercel.app');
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

    // Dots for questions
    const catAnswers = state.answers[ci] || [];
    const dotsHtml = [0, 1, 2].map(qi => {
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
}

function renderCategoryBanner() {
  const cat = state.todayData.categories[state.catIndex];
  $('catEmoji').textContent = cat.emoji;
  $('catName').textContent = cat.name;
  $('catQCount').textContent = `Question ${state.qIndex + 1} of 3`;
}

function renderProgress() {
  const total = 9;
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
  $('catQCount').textContent = `Question ${state.qIndex + 1} of 3`;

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
  state.answeredCount++;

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
  const isLastQ = state.qIndex === 2;
  const isLastCat = state.catIndex === 2;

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
  let totalCorrect = 0;
  const catResults = todayData.categories.map((cat, ci) => {
    const catAnswers = answers[ci] || [];
    const cc = catAnswers.filter(Boolean).length;
    totalCorrect += cc;
    return { cat, catAnswers, cc };
  });

  // Trophy
  const pct = totalCorrect / 9;
  $('resultsTrophy').textContent = pct === 1 ? '◆' : pct >= 0.7 ? '◈' : pct >= 0.4 ? '◇' : '○';
  $('resultsScore').textContent = `${totalCorrect} / 9`;

  // Per-category breakdown
  const catEl = $('resultsCategories');
  catEl.innerHTML = '';
  catResults.forEach(({ cat, catAnswers, cc }) => {
    const row = document.createElement('div');
    row.className = 'result-category-row';
    const dotsHtml = catAnswers.map(a =>
      `<div class="result-dot">${a ? '🟩' : '🟥'}</div>`
    ).join('');
    row.innerHTML = `
      <div class="result-cat-label">
        <span>${cat.emoji}</span>
        <span>${cat.name}</span>
      </div>
      <div class="result-cat-dots">${dotsHtml}</div>
      <span style="font-size:0.8rem;color:var(--clr-text-muted);font-weight:600;justify-self:end;text-align:right">${cc}/3</span>`;
    catEl.appendChild(row);
  });

  // Emoji text
  const emojiText = buildEmojiText();
  $('emojiText').textContent = emojiText;
}

// ── ALREADY PLAYED SCREEN ─────────────────────────────────
function renderAlreadyPlayedScreen() {
  const { answers, todayData } = state;
  let totalCorrect = 0;
  let emojiGrid = '';

  todayData.categories.forEach((cat, ci) => {
    const catAnswers = answers[ci] || [];
    totalCorrect += catAnswers.filter(Boolean).length;
    const row = catAnswers.map(a => a ? '🟩' : '🟥').join('');
    emojiGrid += `${cat.emoji} ${cat.name}\n${row}\n\n`;
  });

  $('alreadyPlayedScore').textContent = `${totalCorrect} / 9`;
  $('alreadyPlayedEmoji').textContent = emojiGrid.trim();

  // Countdown timer
  updateCountdown();
  setInterval(updateCountdown, 1000);
}

function updateCountdown() {
  // Get current Athens time
  const athensTimeStr = new Date().toLocaleString("en-US", { timeZone: "Europe/Athens" });
  const athensNow = new Date(athensTimeStr);

  // Next midnight in Athens
  const athensNext = new Date(athensNow);
  athensNext.setDate(athensNext.getDate() + 1);
  athensNext.setHours(0, 0, 0, 0);

  const diff = athensNext - athensNow;
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1_000);
  $('nextQuizCountdown').textContent =
    `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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

// ── INIT ──────────────────────────────────────────────────
async function init() {
  // Utility: appending ?reset=1 to the URL clears all quiz progress and refreshes
  if (window.location.search.includes('reset=1')) {
    localStorage.clear();
    window.location.href = window.location.pathname;
    return;
  }
  state.todayKey = getTodayKey();
  initTheme();
  renderHeader();

  // Fetch questions
  let data;
  try {
    const res = await fetch('questions.json');
    data = await res.json();
  } catch (e) {
    showToast('Failed to load questions. Please refresh.', true);
    return;
  }

  state.days = data.days;
  const dayIdx = getDayIndex(state.days.length);
  state.todayData = state.days[dayIdx];

  // Initialize answers structure
  state.answers = [[], [], []];

  // Check if already played
  if (hasPlayedToday()) {
    loadProgress();
    renderAlreadyPlayedScreen();
    showScreen('alreadyPlayed');
    return;
  }

  // Load partial progress (if page was refreshed mid-game)
  loadProgress();

  // Restore state from partial progress
  if (state.answers.some(arr => arr.length > 0)) {
    // Figure out where we are
    for (let ci = 0; ci < 3; ci++) {
      if ((state.answers[ci] || []).length < 3) {
        state.catIndex = ci;
        state.qIndex = state.answers[ci]?.length || 0;
        break;
      }
    }
  }

  // Show intro
  renderIntroScreen();
  showScreen('intro');

  // Bind start button
  $('btnStartQuiz').addEventListener('click', () => {
    showScreen('game');
    renderCategoryTabs();
    renderCategoryBanner();
    renderProgress();
    renderQuestion();
  });

  // Bind share button (already-played)
  $('btnShareAgain').addEventListener('click', () => {
    shareResults(buildEmojiText());
  });

  // Bind copy button (results)
  $('btnCopyShare').addEventListener('click', () => {
    shareResults(buildEmojiText());
  });
}

// Kick off
init();
