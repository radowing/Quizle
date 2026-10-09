/* =========================================================
   QUIZLE – js/icons.js
   Centralized SVG icon registry.

   All UI icons live here. Share text (buildEmojiText) is
   intentionally left as emoji and is NOT affected.

   Design language: filled glyphs with a 2-tone accent.
   Each icon has a bold primary filled shape and a clearly
   visible lighter accent for interior detail. No outlines,
   no background tiles.

   Usage:
     getIcon('streak')                    → SVG string
     getIcon('trophy', { size: 40 })      → sized SVG
     getCategoryIcon('Geography')         → category SVG
     getCategoryIcon('Food & Drinks', { size: 24 })
   ========================================================= */

'use strict';

// ── GLOBAL ICON PACK STATE ───────────────────────────────────────────
window.AVAILABLE_PACKS = ['emoji', 'sketch', '2-tone-color', '2-tone', 'filled'];
window.ACTIVE_PACK = localStorage.getItem('activeIconPack') || '2-tone';

if (window.ACTIVE_PACK === 'default') {
  window.ACTIVE_PACK = '2-tone';
  localStorage.setItem('activeIconPack', '2-tone');
}

// Migrate old useEmojis setting if present
if (localStorage.getItem('useEmojis') === 'true') {
  window.ACTIVE_PACK = 'emoji';
  localStorage.removeItem('useEmojis');
} else if (localStorage.getItem('useEmojis') === 'false') {
  window.ACTIVE_PACK = '2-tone';
  localStorage.removeItem('useEmojis');
}

const EMOJI_MAP = {
  streak: '🔥',
  trophy: '🏆',
  medal_gold: '🥇',
  medal_silver: '🥈',
  medal_bronze: '🥉',
  user: '👤',
  celebration: '🎉',
  clipboard: '📋',
  theme_light: '○',
  theme_dark: '◑',
  play: '▶',
  share: '↑',
  back: '←',
  back_hook: '↩',
  sparkles: '✨',
  
  cat_geography: '🌍',
  cat_science: '🔬',
  cat_movies: '🎬',
  cat_history: '📜',
  cat_music: '🎵',
  cat_technology: '💻',
  cat_sports: '⚽',
  cat_nature: '🍃',
  cat_food: '🍔',
  cat_art: '🎨',
  cat_tv: '📺',
  cat_mythology: '⚡',
  cat_famous: '🌟',
  cat_knowledge: '🧠',
  cat_animals: '🦁',
  cat_games: '🎮',
};

// ── ICON REGISTRY ─────────────────────────────────────────
// UI icons are now located in assets/packs/*.svg as SVG sprites.

// ── CATEGORY → ICON KEY MAP ──────────────────────────────
// Normalized category names (lowercase, non-alphanumeric → _)
// mapped to their corresponding key in ICONS.
const CATEGORY_KEY_MAP = {
  geography:         'cat_geography',
  science:           'cat_science',
  movies:            'cat_movies',
  history:           'cat_history',
  music:             'cat_music',
  technology:        'cat_technology',
  sports:            'cat_sports',
  nature_animals:    'cat_nature',
  food_drinks:       'cat_food',
  art_culture:       'cat_art',
  tv_series:         'cat_tv',
  mythology:         'cat_mythology',
  famous_people:     'cat_famous',
  general_knowledge: 'cat_knowledge',
  animals:           'cat_animals',
  video_games:       'cat_games',
};

// ── HELPERS ───────────────────────────────────────────────

/**
 * Returns an <svg> HTML string for a given UI icon key, or the native
 * emoji if window.ACTIVE_PACK is 'emoji'.
 * Width, height, and class are injected so the caller controls sizing.
 * Returns an empty string if the key is not found.
 *
 * @param {string} key              - Key in the pack (e.g. 'streak', 'trophy')
 * @param {object} [opts]
 * @param {number} [opts.size=20]   - Pixel size applied as width and height
 * @param {string} [opts.className='icon'] - CSS class(es) on the <svg> element
 */
function getIcon(key, opts = {}) {
  if (window.ACTIVE_PACK === 'emoji' && EMOJI_MAP[key]) return EMOJI_MAP[key];
  
  const { size = 20, className = 'icon' } = opts;
  const pack = window.ACTIVE_PACK === 'emoji' ? 'sketch' : window.ACTIVE_PACK;
  
  return `<svg width="${size}" height="${size}" class="${className}" aria-hidden="true" fill="none"><use href="assets/packs/${pack}.svg#icon-${key}"></use></svg>`;
}

/**
 * Returns an <svg> HTML string for a quiz category by name.
 * Normalizes the name, performs a direct map lookup, then falls back
 * to a partial-match scan, and finally to the general-knowledge icon.
 *
 * @param {string} name     - Category name as it appears in questions.json
 * @param {object} [opts]   - Same as getIcon
 */
function getCategoryIcon(name, opts = {}) {
  const normalized = (name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

  // Direct match first; partial match as fallback
  const partialKey = Object.keys(CATEGORY_KEY_MAP).find(
    k => normalized.includes(k) || k.includes(normalized)
  );
  const iconKey = CATEGORY_KEY_MAP[normalized] ||
    (partialKey ? CATEGORY_KEY_MAP[partialKey] : 'cat_knowledge');

  return getIcon(iconKey, opts);
}
