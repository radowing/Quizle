// Game screen: category tabs, banner, progress bar and the current question.

import { $, escapeHtml } from '../ui.js';
import { state, countAnswered } from '../state.js';
import { getCategoryIcon } from '../icons.js';

const LETTERS = ['A', 'B', 'C', 'D'];

export function renderCategoryTabs() {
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

/** Shows the current question; `onAnswer(selectedIdx, correctIdx, button)` runs on a click. */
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
    btn.innerHTML = `<span class="option-letter">${LETTERS[i]}</span><span class="option-text">${escapeHtml(opt)}</span>`;
    btn.addEventListener('click', () => onAnswer(i, q.answer, btn));
    grid.appendChild(btn);
  });

  $('questionCard').style.opacity = '1';
}

/** Locks the options and marks the picked one (and the right one, if wrong). */
export function revealAnswer(selectedIdx, correctIdx, clickedBtn) {
  document.querySelectorAll('.option-btn').forEach(b => { b.disabled = true; });
  const isCorrect = selectedIdx === correctIdx;
  clickedBtn.classList.add(isCorrect ? 'option--correct' : 'option--wrong');
  if (!isCorrect) $(`opt_${correctIdx}`)?.classList.add('option--reveal-correct');
  return isCorrect;
}
