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

// ── GLOBAL EMOJI TOGGLE ───────────────────────────────────────────
// Set this flag to TRUE to easily swap every icon in the app back
// to the original native emojis.
window.USE_EMOJIS = localStorage.getItem('useEmojis') === 'true';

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
  sparkle: '✦',
  wand: '✨',
  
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
// All SVGs share viewBox="0 0 24 24". Width/height/class are
// injected at call-time by getIcon().

const ICONS = {

  // ── UI Icons ──────────────────────────────────────────

  /** Bold 2-tone flame – streak counter */
  streak: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M12 2 C17 6 20 10 20 15 C20 19.4 16.4 23 12 23 C7.6 23 4 19.4 4 15 C4 11 7 8 8 5 C9.5 9 10 12 11.5 12.5 C12.5 12.5 12.5 7 12 2 Z" fill="#f97316" />
    <path d="M12 11.5 C14.5 13.5 15.5 17 12 19.5 C8.5 17 9.5 13.5 12 11.5 Z" fill="#ffedd5" />
  </svg>`,

  /** Filled trophy cup – leaderboard */
  trophy: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M6 6 H3.5 A2.5 2.5 0 0 0 6 11 M18 6 H20.5 A2.5 2.5 0 0 1 18 11" stroke="#eab308" stroke-width="1.8" stroke-linecap="round" />
    <path d="M6 4 H18 V8 C18 12 15 15 12 15 C9 15 6 12 6 8 V4 Z" fill="#fef08a" stroke="#eab308" stroke-width="1.8" stroke-linejoin="round" />
    <path d="M12 15 V20 M8 20 H16" stroke="#eab308" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
  </svg>`,

  /** Filled gold medal – 1st place */
  medal_gold: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M6 2 L12 11 L18 2 H13.5 L12 5 L10.5 2 Z" fill="#fef08a" stroke="#eab308" stroke-width="1.8" stroke-linejoin="round" />
    <circle cx="12" cy="15.5" r="6.5" fill="#fef08a" stroke="#eab308" stroke-width="1.8" />
    <path d="M11 14 L12 14 V17 M10.5 17 H13.5" stroke="#eab308" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
  </svg>`,

  /** Filled silver medal – 2nd place */
  medal_silver: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M6 2 L12 11 L18 2 H13.5 L12 5 L10.5 2 Z" fill="#e2e8f0" stroke="#64748b" stroke-width="1.8" stroke-linejoin="round" />
    <circle cx="12" cy="15.5" r="6.5" fill="#e2e8f0" stroke="#64748b" stroke-width="1.8" />
    <path d="M10.5 14 C10.5 13 13.5 13 13.5 15 C13.5 16 10.5 17.5 10.5 17.5 H13.5" stroke="#64748b" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
  </svg>`,

  /** Filled bronze medal – 3rd place */
  medal_bronze: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M6 2 L12 11 L18 2 H13.5 L12 5 L10.5 2 Z" fill="#ffedd5" stroke="#b45309" stroke-width="1.8" stroke-linejoin="round" />
    <circle cx="12" cy="15.5" r="6.5" fill="#ffedd5" stroke="#b45309" stroke-width="1.8" />
    <path d="M10.5 13.5 H13.5 L12 15.5 C13.5 15.5 13.5 17.5 12 17.5 C10.5 17.5 10.5 16.5 10.5 16.5" stroke="#b45309" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
  </svg>`,

  /** Filled person silhouette – user identity */
  user: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M4 21 C4 16.5 7 14 12 14 C17 14 20 16.5 20 21 Z" fill="#dbeafe" stroke="#3b82f6" stroke-width="1.8" stroke-linejoin="round" />
    <circle cx="12" cy="8" r="4.5" fill="#dbeafe" stroke="#3b82f6" stroke-width="1.8" />
  </svg>`,

  /** Filled star burst – save-done success */
  celebration: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M10 8 C8 4 13 2 15 5" stroke="#d946ef" stroke-width="1.8" stroke-linecap="round" />
    <path d="M12.5 10.5 C15 7 18 8 21 4" stroke="#d946ef" stroke-width="1.8" stroke-linecap="round" />
    <path d="M15 13 C19 12 22 15 19 18" stroke="#d946ef" stroke-width="1.8" stroke-linecap="round" />
    <path d="M3.5 20.5 L9.5 9.5 A4 4 0 0 1 14.5 14.5 Z" fill="#fae8ff" stroke="#d946ef" stroke-width="1.8" stroke-linejoin="round" />
    <circle cx="11" cy="4" r="1.2" fill="#d946ef" />
    <circle cx="20" cy="10" r="1.5" fill="#d946ef" />
    <circle cx="16.5" cy="15.5" r="1.2" fill="#d946ef" />
  </svg>`,

  /** Filled clipboard – save-done already-saved */
  clipboard: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="5" y="6" width="14" height="15" rx="2" fill="#f1f5f9" stroke="#64748b" stroke-width="1.8" />
    <rect x="9" y="3" width="6" height="4" rx="1" fill="#f1f5f9" stroke="#64748b" stroke-width="1.8" stroke-linejoin="round" />
    <line x1="9" y1="11" x2="15" y2="11" stroke="#64748b" stroke-width="1.5" stroke-linecap="round" />
    <line x1="9" y1="15" x2="13" y2="15" stroke="#64748b" stroke-width="1.5" stroke-linecap="round" />
  </svg>`,

  /** Filled sun – theme toggle (light mode) */
  theme_light: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="12" cy="12" r="4.5" fill="currentColor"/>
    <path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`,

  /** Filled crescent – theme toggle (dark mode) */
  theme_dark: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M21 12.8A9.5 9.5 0 1111.2 3 7.5 7.5 0 0021 12.8z" fill="currentColor"/>
  </svg>`,

  /** Filled play triangle – Start Quiz button */
  play: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M6 4 L21 12 L6 20 Z" fill="#dcfce7" stroke="#22c55e" stroke-width="1.8" stroke-linejoin="round" />
  </svg>`,

  /** Filled upload arrow – Share Results */
  share: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M7.5 7.5 L16.5 10.5 M7.5 16.5 L16.5 13.5" stroke="#3b82f6" stroke-width="1.8" stroke-linecap="round" />
    <circle cx="18" cy="12" r="3" fill="#dbeafe" stroke="#3b82f6" stroke-width="1.8" />
    <circle cx="6" cy="6" r="3" fill="#dbeafe" stroke="#3b82f6" stroke-width="1.8" />
    <circle cx="6" cy="18" r="3" fill="#dbeafe" stroke="#3b82f6" stroke-width="1.8" />
  </svg>`,

  /** Thick left arrow – back buttons */
  back: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M10.5 19.5 L3 12 M3 12 L10.5 4.5 M3 12 H21" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  /** Thick hook arrow – alternate back buttons */
  back_hook: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M10.5 19.5 L3 12 M3 12 L10.5 4.5 M3 12 H21" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  /** Sparkle / Four-pointed star – 100 day badge */
  sparkle: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M12 2 Q12 12 2 12 Q12 12 12 22 Q12 12 22 12 Q12 12 12 2 Z" fill="#fef08a" stroke="#eab308" stroke-width="1.8" stroke-linejoin="round" />
  </svg>`,

  /** Sparkles cluster – style toggle */
  wand: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M10 2 Q10 10 2 10 Q10 10 10 18 Q10 10 18 10 Q10 10 10 2 Z" fill="#fef08a" stroke="#eab308" stroke-width="1.5" stroke-linejoin="round" />
    <path d="M20 1 Q20 5 16 5 Q20 5 20 9 Q20 5 24 5 Q20 5 20 1 Z" fill="#fde68a" stroke="#eab308" stroke-width="1.2" stroke-linejoin="round" />
    <path d="M18 14 Q18 18 14 18 Q18 18 18 22 Q18 18 22 18 Q18 18 18 14 Z" fill="#fde68a" stroke="#eab308" stroke-width="1.2" stroke-linejoin="round" />
  </svg>`,

  // ── Category Icons ─────────────────────────────────────

  /** Globe with clipped grid lines – Geography */
  cat_geography: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <clipPath id="globe-clip">
        <circle cx="12" cy="12" r="9.5" />
      </clipPath>
    </defs>
    <circle cx="12" cy="12" r="9.5" fill="#a8f2e1" />
    <g clip-path="url(#globe-clip)" stroke="#02a98f" stroke-width="1.8" stroke-linecap="round">
      <line x1="12" y1="2.5" x2="12" y2="21.5" />
      <line x1="2.5" y1="12" x2="21.5" y2="12" />
      <ellipse cx="12" cy="12" rx="4.6" ry="9.5" fill="none" />
      <line x1="2" y1="7.2" x2="22" y2="7.2" />
      <line x1="2" y1="16.8" x2="22" y2="16.8" />
    </g>
    <circle cx="12" cy="12" r="9.5" stroke="#02a98f" stroke-width="1.8" />
  </svg>`,

  /** Three-orbit atom with filled nucleus – Science */
  cat_science: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g fill="#c4e3f5">
      <ellipse cx="12" cy="12" rx="3.6" ry="9.2" />
      <ellipse cx="12" cy="12" rx="3.6" ry="9.2" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="3.6" ry="9.2" transform="rotate(120 12 12)" />
    </g>
    <g stroke="#3088d2" stroke-width="1.8" fill="none">
      <ellipse cx="12" cy="12" rx="3.6" ry="9.2" />
      <ellipse cx="12" cy="12" rx="3.6" ry="9.2" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="3.6" ry="9.2" transform="rotate(120 12 12)" />
    </g>
    <circle cx="12" cy="12" r="2.5" fill="#3088d2" />
  </svg>`,

  /** Clapperboard with tilted top and stripe detail – Movies */
  cat_movies: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <clipPath id="clapper-top-clip">
        <rect x="2.5" y="4.5" width="19" height="3.6" rx="1.5" />
      </clipPath>
      <clipPath id="clapper-bottom-clip">
        <rect x="2.5" y="9.5" width="19" height="11.5" rx="2.5" />
      </clipPath>
    </defs>
    <g transform="rotate(-12 3 8)">
      <rect x="2.5" y="4.5" width="19" height="3.6" rx="1.5" fill="#e23d44" />
      <g clip-path="url(#clapper-top-clip)" fill="#ffcfcf">
        <polygon points="6.5,4.5 9,4.5 7,8.1 4.5,8.1" />
        <polygon points="11.5,4.5 14,4.5 12,8.1 9.5,8.1" />
        <polygon points="16.5,4.5 19,4.5 17,8.1 14.5,8.1" />
      </g>
    </g>
    <rect x="2.5" y="9.5" width="19" height="11.5" rx="2.5" fill="#e23d44" />
    <g clip-path="url(#clapper-bottom-clip)" fill="#ffcfcf">
      <polygon points="6.5,9.5 9,9.5 7,13.1 4.5,13.1" />
      <polygon points="11.5,9.5 14,9.5 12,13.1 9.5,13.1" />
      <polygon points="16.5,9.5 19,9.5 17,13.1 14.5,13.1" />
    </g>
    <path d="M2.5 7.5 C2 8.2 2 9 2.5 9.8" stroke="#e23d44" stroke-width="1.8" stroke-linecap="round" />
  </svg>`,

  /** Temple columns with triangle pediment – History */
  cat_history: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g fill="#fde68a" stroke="#d97706" stroke-width="1.8" stroke-linejoin="round">
      <rect x="4.2" y="11.4" width="3.6" height="7.6" />
      <rect x="10.2" y="11.4" width="3.6" height="7.6" />
      <rect x="16.2" y="11.4" width="3.6" height="7.6" />
    </g>
    <path d="M12 2.5 L3.5 8.5 H20.5 Z" fill="#fde68a" stroke="#d97706" stroke-width="1.8" stroke-linejoin="round" />
    <circle cx="12" cy="6.2" r="1.2" fill="#d97706" />
    <rect x="3" y="9.4" width="18" height="2" rx="0.5" fill="#d97706" />
    <rect x="2" y="19" width="20" height="3" rx="1" fill="#d97706" />
  </svg>`,

  /** Beamed music notes with note-head ellipses – Music */
  cat_music: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M9 7.5 L19 5.5 V9.5 L9 11.5 Z" fill="#8b5cf6" />
    <path d="M9 16.5 V7.5 L19 5.5 V14.5" stroke="#8b5cf6" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
    <ellipse cx="7.5" cy="17" rx="3.5" ry="2.5" transform="rotate(-20 7.5 17)" fill="#ddd6fe" stroke="#8b5cf6" stroke-width="1.8" />
    <ellipse cx="16.5" cy="15" rx="3.5" ry="2.5" transform="rotate(-20 16.5 15)" fill="#ddd6fe" stroke="#8b5cf6" stroke-width="1.8" />
  </svg>`,

  /** Chip with line-style pins and inner core – Technology */
  cat_technology: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g stroke="#4f46e5" stroke-width="1.8" stroke-linecap="round">
      <line x1="9" y1="2.5" x2="9" y2="6" />
      <line x1="15" y1="2.5" x2="15" y2="6" />
      <line x1="9" y1="18" x2="9" y2="21.5" />
      <line x1="15" y1="18" x2="15" y2="21.5" />
      <line x1="2.5" y1="9" x2="6" y2="9" />
      <line x1="2.5" y1="15" x2="6" y2="15" />
      <line x1="18" y1="9" x2="21.5" y2="9" />
      <line x1="18" y1="15" x2="21.5" y2="15" />
    </g>
    <rect x="6" y="6" width="12" height="12" rx="2.5" fill="#e0e7ff" stroke="#4f46e5" stroke-width="1.8" stroke-linejoin="round" />
    <rect x="9.5" y="9.5" width="5" height="5" rx="1" fill="#4f46e5" />
  </svg>`,

  /** Tennis ball with curved seams – Sports */
  cat_sports: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" fill="#ffedd5" stroke="#ea580c" stroke-width="1.8" />
    <g stroke="#ea580c" stroke-width="1.8" stroke-linecap="round">
      <line x1="12" y1="2.5" x2="12" y2="21.5" />
      <line x1="2.5" y1="12" x2="21.5" y2="12" />
      <path d="M 5.3 5.3 C 9 9 9 15 5.3 18.7" />
      <path d="M 18.7 5.3 C 15 9 15 15 18.7 18.7" />
    </g>
  </svg>`,

  /** Curved leaf with midrib and stem – Nature & Animals */
  cat_nature: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M20.5 3.5 C20.5 14 13.5 20.5 4.5 19.5 C3.5 10.5 10 3.5 20.5 3.5 Z" fill="#ecfccb" stroke="#65a30d" stroke-width="1.8" stroke-linejoin="round" />
    <path d="M4.5 19.5 L2 22" stroke="#65a30d" stroke-width="1.8" stroke-linecap="round" />
    <path d="M4.5 19.5 C8 16 13 11 18.5 5.5" stroke="#65a30d" stroke-width="1.8" stroke-linecap="round" />
  </svg>`,

  /** Tea mug with handle and steam – Food & Drinks */
  cat_food: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M17 11.5 H18.5 C20.5 11.5 20.5 16 18.5 16 H17" stroke="#e11d48" stroke-width="1.8" stroke-linecap="round" />
    <path d="M5 9 V15 A4 4 0 0 0 9 19 H13 A4 4 0 0 0 17 15 V9 Z" fill="#ffe4e6" stroke="#e11d48" stroke-width="1.8" stroke-linejoin="round" />
    <line x1="3" y1="21.5" x2="19" y2="21.5" stroke="#e11d48" stroke-width="1.8" stroke-linecap="round" />
    <line x1="9" y1="3" x2="9" y2="6.5" stroke="#e11d48" stroke-width="1.8" stroke-linecap="round" />
    <line x1="13" y1="4.5" x2="13" y2="8" stroke="#e11d48" stroke-width="1.8" stroke-linecap="round" />
  </svg>`,

  /** Tilted palette ellipse with thumb hole and color dots – Art & Culture */
  cat_art: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <mask id="palette-hole">
        <rect width="24" height="24" fill="white" />
        <circle cx="7.5" cy="15" r="2" fill="black" />
      </mask>
    </defs>
    <ellipse cx="12" cy="13" rx="9" ry="8.5" transform="rotate(-15 12 13)" fill="#fce7f3" stroke="#db2777" stroke-width="1.8" mask="url(#palette-hole)" />
    <circle cx="7.5" cy="15" r="2" stroke="#db2777" stroke-width="1.8" />
    <circle cx="12" cy="9.5" r="1.2" fill="#db2777" />
    <circle cx="16" cy="12" r="1.2" fill="#db2777" />
    <circle cx="14" cy="16" r="1.2" fill="#db2777" />
  </svg>`,

  /** TV with antenna arcs and play triangle – TV & Series */
  cat_tv: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M8 3 L12 7 L16 3" stroke="#0ea5e9" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
    <rect x="3" y="7" width="18" height="13" rx="2.5" fill="#e0f2fe" stroke="#0ea5e9" stroke-width="1.8" />
    <polygon points="10.5,10.5 14.5,13.5 10.5,16.5" fill="#0ea5e9" />
  </svg>`,

  /** Amphora/vase with handles – Mythology */
  cat_mythology: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M9.5 6 C4 6 3 12 6.5 13.5 M14.5 6 C20 6 21 12 17.5 13.5" stroke="#7e22ce" stroke-width="1.8" stroke-linecap="round" />
    <path d="M9.5 4 H14.5 V6.5 C14.5 8 19.5 10 19.5 14.5 C19.5 18.5 15 21 12 21 C9 21 4.5 18.5 4.5 14.5 C4.5 10 9.5 8 9.5 6.5 V4 Z" fill="#f3e8ff" stroke="#7e22ce" stroke-width="1.8" stroke-linejoin="round" />
    <line x1="8" y1="4" x2="16" y2="4" stroke="#7e22ce" stroke-width="1.8" stroke-linecap="round" />
  </svg>`,

  /** Person silhouette with star badge – Famous People */
  cat_famous: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="11" cy="8.5" r="4" fill="#ffe4e6" stroke="#f43f5e" stroke-width="1.8" />
    <path d="M4.5 21 C4.5 16.5 7.5 14 11 14 C13 14 14.5 14.8 15.5 16 L15.5 21 Z" fill="#ffe4e6" stroke="#f43f5e" stroke-width="1.8" stroke-linejoin="round" />
    <polygon points="17.5,12.5 18.6,14.8 21.2,15.2 19.3,17.1 19.7,19.7 17.5,18.5 15.3,19.7 15.7,17.1 13.8,15.2 16.4,14.8" fill="#f43f5e" stroke="#f43f5e" stroke-width="1" stroke-linejoin="round" />
  </svg>`,

  /** Lightbulb with filament loop – General Knowledge */
  cat_knowledge: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M9 16.5 C8 15 6 12 6 9 C6 5.5 8.5 3 12 3 C15.5 3 18 5.5 18 9 C18 12 16 15 15 16.5 V18.5 H9 V16.5 Z" fill="#fef08a" stroke="#eab308" stroke-width="1.8" stroke-linejoin="round" />
    <path d="M10 21 H14" stroke="#eab308" stroke-width="1.8" stroke-linecap="round" />
    <path d="M10 18.5 V12 C10 10 11 9 12 9 C13 9 14 10 14 12 V18.5" stroke="#eab308" stroke-width="1.8" stroke-linecap="round" />
  </svg>`,

  /** Outlined paw print with rotated toe pads – Animals */
  cat_animals: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M12 11 C15.5 11 18 14 16.5 17 C15 20 14 20.5 12 20.5 C10 20.5 9 20 7.5 17 C6 14 8.5 11 12 11 Z" fill="#ffedd5" stroke="#b45309" stroke-width="1.8" stroke-linejoin="round" />
    <ellipse cx="6.5" cy="12.5" rx="2" ry="2.5" transform="rotate(-30 6.5 12.5)" fill="#ffedd5" stroke="#b45309" stroke-width="1.8" />
    <ellipse cx="10" cy="7.5" rx="2" ry="3" transform="rotate(-10 10 7.5)" fill="#ffedd5" stroke="#b45309" stroke-width="1.8" />
    <ellipse cx="14" cy="7.5" rx="2" ry="3" transform="rotate(10 14 7.5)" fill="#ffedd5" stroke="#b45309" stroke-width="1.8" />
    <ellipse cx="17.5" cy="12.5" rx="2" ry="2.5" transform="rotate(30 17.5 12.5)" fill="#ffedd5" stroke="#b45309" stroke-width="1.8" />
  </svg>`,

  /** Organic wing-shaped controller with D-pad and buttons – Video Games */
  cat_games: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M4.5 17.5 C2 17.5 1 14 2.5 10 C4 6 7.5 5 12 5 C16.5 5 20 6 21.5 10 C23 14 22 17.5 19.5 17.5 C17 17.5 16 15 15.5 13 C14 14.5 10 14.5 8.5 13 C7 15 8 17.5 4.5 17.5 Z" fill="#cffafe" stroke="#06b6d4" stroke-width="1.8" stroke-linejoin="round" />
    <path d="M5.5 10 H8.5 M7 8.5 V11.5" stroke="#06b6d4" stroke-width="1.5" stroke-linecap="round" />
    <circle cx="17.5" cy="9.5" r="1.2" fill="#06b6d4" />
    <circle cx="15.5" cy="11" r="1.2" fill="#06b6d4" />
  </svg>`,
};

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
 * emoji if window.USE_EMOJIS is true.
 * Width, height, and class are injected so the caller controls sizing.
 * Returns an empty string if the key is not found.
 *
 * @param {string} key              - Key in ICONS (e.g. 'streak', 'trophy')
 * @param {object} [opts]
 * @param {number} [opts.size=20]   - Pixel size applied as width and height
 * @param {string} [opts.className='icon'] - CSS class(es) on the <svg> element
 */
function getIcon(key, opts = {}) {
  if (window.USE_EMOJIS && EMOJI_MAP[key]) return EMOJI_MAP[key];
  
  const { size = 20, className = 'icon' } = opts;
  const svg = ICONS[key];
  if (!svg) return '';
  return svg
    .replace('<svg ', `<svg width="${size}" height="${size}" class="${className}" `)
    .trim();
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
