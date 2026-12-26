// Header streak counter, and the date on the start screen.

import { $ } from '../ui.js';
import { state } from '../state.js';
import { formatDateLabel } from '../dates.js';
import { getStreak } from '../progress.js';

export function renderStreak() {
  const streak = getStreak();
  $('streakCount').textContent = streak;
  $('streakBadge').setAttribute('aria-label', `Current streak: ${streak} day${streak === 1 ? '' : 's'}`);
}

export function renderHeader() {
  $('introDate').textContent = formatDateLabel(state.todayKey);
  renderStreak();
}
