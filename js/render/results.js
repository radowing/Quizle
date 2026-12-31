// Results screen.

import { $, escapeHtml } from '../ui.js';
import { SCORE_SHAPE } from '../config.js';
import { state } from '../state.js';
import { isCrossDevice } from '../storage.js';
import { getCategoryIcon } from '../icons.js';
import { EDITIONS } from '../editions.js';
import { renderNextQuiz } from '../next-quiz.js';
import { scoreAction } from '../score.js';
import { scoreShape } from './score-shape.js';

const categoryRow = (cat, dotsHtml, scoreText) => {
  const row = document.createElement('div');
  row.className = 'result-category-row';
  row.innerHTML = `
        <span class="result-cat-emoji icon-slot" aria-hidden="true">${getCategoryIcon(cat.name)}</span>
        <span class="result-cat-name">${escapeHtml(cat.name)}</span>
        <div class="result-cat-dots">${dotsHtml}</div>
        <span class="result-cat-score">${scoreText}</span>`;
  return row;
};

/** "Save to Leaderboard" while there is a score to save, then "View Leaderboard". */
export function renderScoreButton() {
  $('scoreBtnLabel').textContent = scoreAction() === 'save' ? 'Save to Leaderboard' : 'View Leaderboard';
}

export function renderResults() {
  const { answers, todayData, edition } = state;
  const { hit, miss } = edition.settings;
  const crossDevice = isCrossDevice(state.todayKey);
  let totalCorrect  = 0;
  const catResults  = todayData.categories.map((cat, ci) => {
    const catAnswers = answers[ci] || [];
    const cc         = catAnswers.filter(Boolean).length;
    totalCorrect += cc;
    return { cat, catAnswers, cc };
  });

  // Edition banners on the results screen
  for (const e of EDITIONS) {
    if (e.resultsBannerId) $(e.resultsBannerId)?.classList.toggle('hidden', !edition.isActive(e.id));
  }

  const longScore = state.totalQ > 9 ? ' score-text--long' : '';
  $('resultsScore').innerHTML = `${scoreShape(answers.flat(), SCORE_SHAPE)}<span class="score-text${longScore}">${totalCorrect} / ${state.totalQ}</span>`;
  $('resultsScore').setAttribute('aria-label', `Score: ${totalCorrect} out of ${state.totalQ}`);

  const catEl = $('resultsCategories');
  catEl.innerHTML = '';

  if (crossDevice) {
    todayData.categories.forEach(cat => catEl.appendChild(categoryRow(cat, '', '—')));
    const note = document.createElement('p');
    note.className   = 'cross-device-note';
    note.innerHTML   = 'Detailed breakdown unavailable <span>(saved from another device).</span>';
    catEl.appendChild(note);
  } else {
    catResults.forEach(({ cat, catAnswers, cc }) => {
      const dotsHtml = catAnswers.map((a, qi) =>
        `<div class="result-dot result-dot--${a ? 'hit' : 'miss'}" role="img" aria-label="Question ${qi + 1}: ${a ? 'correct' : 'wrong'}">${a ? hit : miss}</div>`,
      ).join('');
      catEl.appendChild(categoryRow(cat, dotsHtml, `${cc}/${state.qPerCat}`));
    });
  }

  // Hide the share button when score came from another device (no per-question data)
  $('btnCopyShare').classList.toggle('hidden', crossDevice);

  renderScoreButton();
  renderNextQuiz();

  // Reveal the leaderboard button now that the quiz is complete
  $('leaderboardBtn').classList.remove('hidden');
}
