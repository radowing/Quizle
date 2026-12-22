// Header: date badge and streak counter.

import { $ } from '../ui.js';
import { state } from '../state.js';
import { formatDateLabel } from '../dates.js';
import { getStreak } from '../progress.js';

export function renderStreak() {
  $('streakCount').textContent = getStreak();
}

export function renderHeader() {
  $('dateBadge').textContent = formatDateLabel(state.todayKey);
  renderStreak();
}
