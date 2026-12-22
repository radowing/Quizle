// Intro screen: today's categories.

import { $, escapeHtml } from '../ui.js';
import { state } from '../state.js';
import { getCategoryIcon } from '../icons.js';

export function renderIntroScreen() {
  const { introSubLabel } = state.edition.settings;
  const subLabel = $('introSubLabel');
  if (subLabel && introSubLabel) subLabel.textContent = introSubLabel(state.totalCats);

  const preview = $('introCategoryPreview');
  preview.innerHTML = '';
  state.todayData.categories.forEach(cat => {
    const pill = document.createElement('div');
    pill.className = 'intro-cat-pill';
    pill.innerHTML = `<span class="icon-slot">${getCategoryIcon(cat.name)}</span><span>${escapeHtml(cat.name)}</span>`;
    preview.appendChild(pill);
  });
}
