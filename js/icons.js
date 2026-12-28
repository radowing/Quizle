/* =========================================================
   QUIZLE – js/icons.js
   Icon packs: five SVG sprite sets in assets/packs/*.svg and
   native emoji. Share text is always emoji and is not affected.

   Usage:
     initIconPack()                       → once, before any icon is drawn
     getIcon('streak')                    → SVG string (or emoji)
     getIcon('trophy', { size: 40 })      → sized SVG
     getCategoryIcon('Geography')         → category icon
     setIconPack('mono')                  → switch pack, remembered
     getPackPreview('mono')               → sample icon for the settings menu
   ========================================================= */

import { loadIconPack, storeIconPack } from './storage.js';

export const AVAILABLE_PACKS = ['fluent', 'arcade', 'crayon', 'tiles', 'mono', 'emoji'];
const DEFAULT_PACK = 'fluent';

// Packs that no longer exist → the closest one that does
const RETIRED_PACKS = {
  'default':      'fluent',
  '2-tone-color': 'fluent',
  'sketch':       'fluent',
  '2-tone':       'mono',
  'filled':       'mono',
};

let activePack = DEFAULT_PACK;

/** Reads the remembered pack, migrating old settings. */
export function initIconPack() {
  const stored = loadIconPack();
  activePack = AVAILABLE_PACKS.includes(stored) ? stored : RETIRED_PACKS[stored] ?? DEFAULT_PACK;
  if (stored && stored !== activePack) storeIconPack(activePack);
  // Migrate the old useEmojis setting if present
  if (localStorage.getItem('useEmojis') === 'true') {
    activePack = 'emoji';
    localStorage.removeItem('useEmojis');
  } else if (localStorage.getItem('useEmojis') === 'false') {
    activePack = DEFAULT_PACK;
    localStorage.removeItem('useEmojis');
  }
}

export const getActivePack = () => activePack;

/** Switches to `pack` and remembers it. */
export function setIconPack(pack) {
  activePack = pack;
  storeIconPack(pack);
}

export const EMOJI_MAP = {
  streak: '🔥',
  trophy: '🏆',
  medal_gold: '🥇',
  medal_silver: '🥈',
  medal_bronze: '🥉',
  user: '👤',
  celebration: '🎉',
  clipboard: '📋',
  play: '▶',
  share: '↑',
  sparkles: '✨',
  settings: '⚙️',
  stats: '📊',
  
  cat_geography: '🌍',
  cat_science: '🔬',
  cat_movies: '🎬',
  cat_history: '📜',
  cat_music: '🎵',
  cat_technology: '💻',
  cat_sports: '⚽',
  cat_art: '🎭',
  cat_tv: '📺',
  cat_mythology: '⚡',
  cat_famous: '👑',
  cat_food: '🍕',
  cat_knowledge: '🧠',
  cat_animals: '🦁',
  cat_games: '🎮',
};

// ── CATEGORY → ICON KEY MAP ──────────────────────────────
// Normalized category names (lowercase, non-alphanumeric → _)
// mapped to their corresponding key in the packs.
const CATEGORY_KEY_MAP = {
  geography:         'cat_geography',
  science:           'cat_science',
  movies:            'cat_movies',
  history:           'cat_history',
  music:             'cat_music',
  technology:        'cat_technology',
  sports:            'cat_sports',
  art_culture:       'cat_art',
  tv_series:         'cat_tv',
  mythology:         'cat_mythology',
  famous_people:     'cat_famous',
  food_drink:        'cat_food',
  general_knowledge: 'cat_knowledge',
  animals:           'cat_animals',
  video_games:       'cat_games',
};

const emojiHtml = emoji => `<span aria-hidden="true">${emoji}</span>`;
const svgHtml   = (ref, size, className) =>
  `<svg width="${size}" height="${size}" class="${className}" aria-hidden="true" fill="none"><use href="assets/packs/${ref}"></use></svg>`;

/**
 * Returns an <svg> HTML string for a given UI icon key, or the native
 * emoji when the emoji pack is active.
 *
 * @param {string} key              - Key in the pack (e.g. 'streak', 'trophy')
 * @param {object} [opts]
 * @param {number} [opts.size=20]   - Pixel size applied as width and height
 * @param {string} [opts.className='icon'] - CSS class(es) on the <svg> element
 */
export function getIcon(key, opts = {}) {
  // Icons are decorative: screen readers skip them
  if (activePack === 'emoji' && EMOJI_MAP[key]) return emojiHtml(EMOJI_MAP[key]);
  const { size = 20, className = 'icon' } = opts;
  const sprite = activePack === 'emoji' ? DEFAULT_PACK : activePack; // for keys with no emoji, like 'back'
  return svgHtml(`${sprite}.svg#icon-${key}`, size, className);
}

/**
 * Sample icon of a pack, active or not. Drawn from one small file, so that
 * showing the choices doesn't download every pack.
 */
export function getPackPreview(pack) {
  return pack === 'emoji' ? emojiHtml(EMOJI_MAP.cat_geography) : svgHtml(`previews.svg#pack-${pack}`, 20, 'icon');
}

/**
 * Returns the icon for a quiz category by name: direct match on the
 * normalized name, then a partial match, then the general-knowledge icon.
 */
export function getCategoryIcon(name, opts = {}) {
  const normalized = (name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const partialKey = Object.keys(CATEGORY_KEY_MAP).find(
    k => normalized.includes(k) || k.includes(normalized)
  );
  const iconKey = CATEGORY_KEY_MAP[normalized] ||
    (partialKey ? CATEGORY_KEY_MAP[partialKey] : 'cat_knowledge');
  return getIcon(iconKey, opts);
}
