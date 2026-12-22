// Share text (spoiler-free emoji grid) and the share/copy action.

import { showToast } from './ui.js';

const COMPACT_ROW = 3; // categories per line in the compact grid

const chunk = (items, size) => {
  const rows = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size).join('  '));
  return rows;
};

/**
 * Builds the share text. Pure: everything comes in as arguments.
 *   categories   today's categories ({ name, emoji })
 *   answers      one array of booleans per category
 *   dateLabel    e.g. "Mar 10, 2026"
 *   totalQ, qPerCat
 *   crossDevice  score was saved on another device (no per-question data)
 *   settings     edition settings (see editions.js DEFAULT_SETTINGS)
 */
export function buildShareText({ categories, answers, dateLabel, totalQ, qPerCat, crossDevice, settings }) {
  const lines = [`${settings.shareTitle} – ${dateLabel}`, ''];
  const catAnswers = ci => answers[ci] || [];
  let correct = 0;
  categories.forEach((_, ci) => { correct += catAnswers(ci).filter(Boolean).length; });

  if (crossDevice) {
    if (settings.compact) lines.push(...chunk(categories.map(cat => `${cat.emoji}⬛`), COMPACT_ROW), '');
    else lines.push(...categories.map(cat => `${cat.emoji} ${cat.name}`), '');
    lines.push(`Score: ${correct}/${totalQ}`, '📱 Played on another device');
  } else if (settings.compact) {
    const items = categories.map((cat, ci) => `${cat.emoji}${catAnswers(ci)[0] ? '🟩' : '🟥'}`);
    lines.push(...chunk(items, COMPACT_ROW), '', `Score: ${correct}/${totalQ}`);
  } else {
    let hatTricks = 0;
    categories.forEach((cat, ci) => {
      const row = catAnswers(ci);
      if (row.filter(Boolean).length === qPerCat) hatTricks++;
      lines.push(`${cat.emoji} ${cat.name}`, row.map(a => (a ? settings.hit : settings.miss)).join(''), '');
    });
    if (settings.hatTricks && hatTricks > 0) lines.push(`Hat-tricks: ${'🎩'.repeat(hatTricks)}`);
    lines.push(`Score: ${correct}/${totalQ}`);
  }

  lines.push('Play at quizle.me');
  return lines.join('\n');
}

/** Opens the native share sheet, or copies to the clipboard. */
export async function shareResults(text) {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return; // native share sheet handled it
    } catch (e) {
      if (e.name === 'AbortError') return; // user cancelled — do nothing
      // Other errors fall through to clipboard
    }
  }
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // document.execCommand is deprecated; kept as a last-resort fallback
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select(); document.execCommand('copy');
    document.body.removeChild(ta);
  }
  showToast('Copied to clipboard! 🎉');
}
