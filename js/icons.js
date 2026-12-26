/* =========================================================
   QUIZLE – js/icons.js
   Icon packs: four SVG sprite sets in assets/packs/*.svg and
   native emoji. Share text is always emoji and is not affected.

   Usage:
     initIconPack()                       → once, before any icon is drawn
     getIcon('streak')                    → SVG string (or emoji)
     getIcon('trophy', { size: 40 })      → sized SVG
     getCategoryIcon('Geography')         → category icon
     setIconPack('filled')                → switch pack, remembered
   ========================================================= */

import { loadIconPack, storeIconPack } from './storage.js';

export const AVAILABLE_PACKS = ['emoji', 'sketch', '2-tone-color', '2-tone', 'filled'];
const DEFAULT_PACK = '2-tone-color';

let activePack = DEFAULT_PACK;

/** Reads the remembered pack, migrating old settings. */
export function initIconPack() {
  activePack = loadIconPack() || DEFAULT_PACK;
  if (activePack === 'default') {
    activePack = DEFAULT_PACK;
    storeIconPack(DEFAULT_PACK);
  }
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

const EMOJI_MAP = {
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
  back: '←',
  back_hook: '↩',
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
  cat_art: '🎨',
  cat_tv: '📺',
  cat_mythology: '⚡',
  cat_famous: '🌟',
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
  general_knowledge: 'cat_knowledge',
  animals:           'cat_animals',
  video_games:       'cat_games',
};

/**
 * Returns an <svg> HTML string for a given UI icon key, or the native
 * emoji when the emoji pack is active.
 *
 * @param {string} key              - Key in the pack (e.g. 'streak', 'trophy')
 * @param {object} [opts]
 * @param {number} [opts.size=20]   - Pixel size applied as width and height
 * @param {string} [opts.className='icon'] - CSS class(es) on the <svg> element
 * @param {string} [opts.pack]      - Pack to draw from instead of the active one
 */
export function getIcon(key, opts = {}) {
  // Icons are decorative: screen readers skip them
  const { size = 20, className = 'icon', pack = activePack } = opts;
  if (pack === 'emoji' && EMOJI_MAP[key]) return `<span aria-hidden="true">${EMOJI_MAP[key]}</span>`;
  const sprite = pack === 'emoji' ? 'sketch' : pack;
  return `<svg width="${size}" height="${size}" class="${className}" aria-hidden="true" fill="none"><use href="assets/packs/${sprite}.svg#icon-${key}"></use></svg>`;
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
