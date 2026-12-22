// Game screen: category tabs, banner, progress bar and the current question.

import { $, escapeHtml, announce } from '../ui.js';
import { state, countAnswered } from '../state.js';
import { getCategoryIcon } from '../icons.js';

const LETTERS = ['A', 'B', 'C', 'D'];
const MARK    = { correct: '✓', wrong: '✗' };

export function renderCategoryTabs() {
  const tabsEl = $('categoryTabs');
  tabsEl.innerHTML = '';
  state.todayData.categories.forEach((cat, ci) => {
    const tab = document.createElement('li');
    tab.className = 'category-tab';
    if (ci === state.catIndex) {
      tab.classList.add('tab--active');
      tab.setAttribute('aria-current', 'step');
    }
    if (ci  < state.catIndex)  tab.classList.add('tab--done');

    const catAnswers = state.answers[ci] || [];
    const dotsHtml   = Array.from({ length: state.qPerCat }, (_, qi) => {
      let cls = 'tab-dot dot--pending';
      if (qi < catAnswers.length)
        cls = catAnswers[qi] ? 'tab-dot dot--correct' : 'tab-dot dot--wrong';
      return `<div class="${cls}"></div>`;
    }).join('');
    const correct = catAnswers.filter(Boolean).length;
    const summary = catAnswers.length
      ? `${correct} of ${catAnswers.length} answered correctly`
      : 'not started';

    tab.innerHTML = `
      <span class="tab-emoji icon-slot" aria-hidden="true">${getCategoryIcon(cat.name)}</span>
      <span class="tab-label">${escapeHtml(cat.name)}</span>
      <span class="sr-only">: ${summary}</span>
      <div class="tab-dots" aria-hidden="true">${dotsHtml}</div>`;
    tabsEl.appendChild(tab);
  });

  // With many tabs (100-day edition) keep the active one in view
  if (state.edition.settings.scrollTabs) {
    const activeTab = tabsEl.querySelector('.tab--active');
    if (activeTab) activeTab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
}

export function renderCategoryBanner() {
  const cat = state.todayData.categories[state.catIndex];
  $('catEmoji').innerHTML = getCategoryIcon(cat.name);
  $('catEmoji').classList.add('icon-slot');
  $('catName').textContent   = cat.name;
  $('catQCount').textContent = `Question ${state.qIndex + 1} of ${state.qPerCat}`;
}

export function renderProgress() {
  const done = countAnswered(state.answers);
  $('progressFill').style.width  = `${(done / state.totalQ) * 100}%`;
  $('progressLabel').textContent = `${done} / ${state.totalQ}`;
}

/**
 * Shows the current question; `onAnswer(selectedIdx, correctIdx, button)` runs
 * on a click. Focus moves to the question so screen readers read it next.
 */
export function renderQuestion(onAnswer) {
  const q = state.todayData.categories[state.catIndex].questions[state.qIndex];

  $('questionNumber').textContent = `Category ${state.catIndex + 1} · Question ${state.qIndex + 1}`;
  $('questionText').textContent   = q.q;
  $('catQCount').textContent      = `Question ${state.qIndex + 1} of ${state.qPerCat}`;

  const grid = $('optionsGrid');
  grid.innerHTML = '';
  q.options.forEach((opt, i) => {
    const btn     = document.createElement('button');
    btn.className = 'option-btn';
    btn.id        = `opt_${i}`;
    btn.dataset.text = opt;
    btn.setAttribute('aria-keyshortcuts', `${i + 1} ${LETTERS[i]}`); // see the keydown handler in main.js
    btn.innerHTML = `<span class="option-letter" aria-hidden="true">${LETTERS[i]}</span>`
                  + `<span class="sr-only">${LETTERS[i]}: </span>`
                  + `<span class="option-text">${escapeHtml(opt)}</span>`;
    btn.addEventListener('click', () => onAnswer(i, q.answer, btn));
    grid.appendChild(btn);
  });

  $('questionCard').style.opacity = '1';
  $('questionText').focus({ preventScroll: true });
}

/** Picks option `index` (0–3) if the current question is still open. Returns true if picked. */
export function pickOption(index) {
  const btn = $(`opt_${index}`);
  if (!btn || btn.disabled) return false;
  btn.click();
  return true;
}

function markOption(btn, kind, label) {
  btn.querySelector('.option-letter').textContent = MARK[kind];
  btn.insertAdjacentHTML('beforeend', `<span class="sr-only"> (${label})</span>`);
}

/** Locks the options and marks the picked one (and the right one, if wrong) with ✓/✗. */
export function revealAnswer(selectedIdx, correctIdx, clickedBtn) {
  document.querySelectorAll('.option-btn').forEach(b => { b.disabled = true; });
  const isCorrect = selectedIdx === correctIdx;
  clickedBtn.classList.add(isCorrect ? 'option--correct' : 'option--wrong');
  markOption(clickedBtn, isCorrect ? 'correct' : 'wrong', isCorrect ? 'correct' : 'your answer, wrong');

  const correctBtn = $(`opt_${correctIdx}`);
  if (!isCorrect && correctBtn) {
    correctBtn.classList.add('option--reveal-correct');
    markOption(correctBtn, 'correct', 'correct answer');
  }
  announce(isCorrect ? 'Correct!' : `Wrong. The answer is ${correctBtn?.dataset.text ?? ''}.`);
  return isCorrect;
}
