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

  /** Solid globe with grid lines – Geography */
  cat_geography: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#0d9488"/>
    <ellipse cx="12" cy="12" rx="4.5" ry="10" stroke="#ccfbf1" stroke-width="1.5" fill="none"/>
    <path d="M2.5 8.5h19M2 12h20M2.5 15.5h19" stroke="#ccfbf1" stroke-width="1.5"/>
  </svg>`,

  /** Thick-orbit atom with filled nucleus – Science */
  cat_science: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <ellipse cx="12" cy="12" rx="10" ry="3.5" stroke="#3b82f6" stroke-width="2.5" fill="none"/>
    <ellipse cx="12" cy="12" rx="10" ry="3.5" stroke="#2563eb" stroke-width="2.5" fill="none" transform="rotate(60 12 12)"/>
    <ellipse cx="12" cy="12" rx="10" ry="3.5" stroke="#60a5fa" stroke-width="2.5" fill="none" transform="rotate(120 12 12)"/>
    <circle cx="12" cy="12" r="3.5" fill="#2563eb"/>
    <circle cx="12" cy="12" r="1.5" fill="#bfdbfe" opacity="0.9"/>
  </svg>`,

  /** Solid clapperboard with light stripes – Movies */
  cat_movies: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="3" y="9" width="18" height="13" rx="2" fill="#ef4444" opacity="0.85"/>
    <rect x="3" y="3" width="18" height="7.5" rx="2" fill="#dc2626"/>
    <path d="M7.5 3.5l2.5 7M13 3.5l2.5 7M18.5 3.5l2 7" stroke="#fca5a5" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M3 9.5h18" stroke="#b91c1c" stroke-width="1.5"/>
  </svg>`,

  /** Solid columns with pediment – History */
  cat_history: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M2.5 7L12 2.5 21.5 7H2.5z" fill="#d97706"/>
    <rect x="4.5" y="7" width="4" height="12.5" rx="0.5" fill="#f59e0b"/>
    <rect x="10" y="7" width="4" height="12.5" rx="0.5" fill="#f59e0b"/>
    <rect x="15.5" y="7" width="4" height="12.5" rx="0.5" fill="#f59e0b"/>
    <rect x="4.5" y="7" width="4" height="2.5" fill="#fde68a" opacity="0.65"/>
    <rect x="10" y="7" width="4" height="2.5" fill="#fde68a" opacity="0.65"/>
    <rect x="15.5" y="7" width="4" height="2.5" fill="#fde68a" opacity="0.65"/>
    <rect x="2" y="19.5" width="20" height="2.5" rx="1" fill="#d97706"/>
  </svg>`,

  /** Solid beamed double note – Music */
  cat_music: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="6.5" cy="19" r="3.5" fill="#7c3aed"/>
    <circle cx="16.5" cy="16" r="3.5" fill="#7c3aed"/>
    <circle cx="6.5" cy="19" r="1.5" fill="#c4b5fd" opacity="0.75"/>
    <circle cx="16.5" cy="16" r="1.5" fill="#c4b5fd" opacity="0.75"/>
    <rect x="9.5" y="5.5" width="2" height="13.5" rx="1" fill="#7c3aed"/>
    <rect x="19.5" y="3" width="2" height="13.5" rx="1" fill="#7c3aed"/>
    <rect x="9.5" y="3" width="12" height="3" rx="1.5" fill="#a78bfa"/>
  </svg>`,

  /** Solid chip body with pins – Technology */
  cat_technology: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="6" y="6" width="12" height="12" rx="2.5" fill="#0891b2"/>
    <rect x="9" y="9" width="6" height="6" rx="1" fill="#67e8f9" opacity="0.65"/>
    <rect x="3" y="8.5" width="2.5" height="2" rx="1" fill="#0891b2"/>
    <rect x="3" y="12" width="2.5" height="2" rx="1" fill="#0891b2"/>
    <rect x="3" y="15.5" width="2.5" height="2" rx="1" fill="#0891b2"/>
    <rect x="18.5" y="8.5" width="2.5" height="2" rx="1" fill="#0891b2"/>
    <rect x="18.5" y="12" width="2.5" height="2" rx="1" fill="#0891b2"/>
    <rect x="18.5" y="15.5" width="2.5" height="2" rx="1" fill="#0891b2"/>
    <rect x="8.5" y="3" width="2" height="2.5" rx="1" fill="#0891b2"/>
    <rect x="12" y="3" width="2" height="2.5" rx="1" fill="#0891b2"/>
    <rect x="15.5" y="3" width="2" height="2.5" rx="1" fill="#0891b2"/>
    <rect x="8.5" y="18.5" width="2" height="2.5" rx="1" fill="#0891b2"/>
    <rect x="12" y="18.5" width="2" height="2.5" rx="1" fill="#0891b2"/>
    <rect x="15.5" y="18.5" width="2" height="2.5" rx="1" fill="#0891b2"/>
  </svg>`,

  /** Solid ball with pentagon stitching – Sports */
  cat_sports: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#16a34a"/>
    <path d="M12 6l2 5.5h6L15.5 15l2 5.5L12 17.5 8.5 20.5l2-5.5L6 15l6-.5L12 6z" fill="#14532d" opacity="0.6"/>
    <circle cx="12" cy="12" r="3" fill="#22c55e" opacity="0.4"/>
  </svg>`,

  /** Solid filled teardrop leaf – Nature & Animals */
  cat_nature: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M12 21.5C12 21.5 3 16 3 9.5A9 9 0 0121 9.5c0 6.5-9 12-9 12z" fill="#16a34a"/>
    <path d="M12 21.5C12 21.5 5.5 16.5 5.5 10.5A6.5 6.5 0 0118.5 10.5c0 6-6.5 11-6.5 11z" fill="#4ade80" opacity="0.4"/>
    <path d="M12 21.5V9.5" stroke="#bbf7d0" stroke-width="2" stroke-linecap="round"/>
  </svg>`,

  /** Solid fork and knife – Food & Drinks */
  cat_food: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="7" y="12" width="4" height="10" rx="2" fill="#ea580c"/>
    <rect x="7.3" y="2" width="1.5" height="9.5" rx=".75" fill="#ea580c"/>
    <rect x="9.7" y="2" width="1.5" height="9.5" rx=".75" fill="#ea580c"/>
    <path d="M7 10.5c0 1.5 1.5 2.5 3.5 2.5" fill="none" stroke="#f97316" stroke-width="1.5" opacity="0.7"/>
    <path d="M14.5 2.5c2.5 1 4.5 3.5 4.5 7v1.5H14.5V2.5z" fill="#f97316"/>
    <rect x="14.5" y="11" width="4.5" height="11" rx="2" fill="#ea580c"/>
  </svg>`,

  /** Filled palette with vivid paint dots – Art & Culture */
  cat_art: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M12 3a9 9 0 00-9 9c0 2.5 1.5 4 3.5 4 1 0 2-.8 2.5-1.5.5-.8 1.2-1.5 2-1.5 1.5 0 2 1.2 2 2.5 0 1.5 1.5 2.5 3 2.5A7.5 7.5 0 0021 11.5 9 9 0 0012 3z" fill="#ec4899"/>
    <circle cx="8" cy="9" r="2.2" fill="#7c3aed"/>
    <circle cx="12" cy="5.5" r="2.2" fill="#2563eb"/>
    <circle cx="16.5" cy="8.5" r="2.2" fill="#16a34a"/>
    <circle cx="17" cy="13" r="2.2" fill="#f59e0b"/>
  </svg>`,

  /** Solid TV body with screen and play caret – TV & Series */
  cat_tv: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="2" y="4" width="20" height="14" rx="2.5" fill="#4338ca"/>
    <rect x="4" y="6" width="16" height="10" rx="1.5" fill="#818cf8" opacity="0.5"/>
    <path d="M9 18.5h6M12 18v3.5" stroke="#4338ca" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    <path d="M9.5 9.5l6 3-6 3V9.5z" fill="#e0e7ff" opacity="0.95"/>
  </svg>`,

  /** Solid 2-tone lightning bolt – Mythology */
  cat_mythology: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M13.5 2L4 14h8L9.5 22 20.5 10H13L13.5 2z" fill="#ca8a04"/>
    <path d="M13 4.5L6.5 13.5h5.5L10.5 19 18 11H12.5L13 4.5z" fill="#fde68a" opacity="0.5"/>
  </svg>`,

  /** Solid 2-tone five-point star – Famous People */
  cat_famous: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M12 2l2.7 8H22l-6.5 4.5 2.5 7.5L12 17.5l-6 4.5 2.5-7.5L2 10h7.3L12 2z" fill="#b45309"/>
    <path d="M12 5.5l1.8 5.5h5.5L15 14l1.7 5L12 16.5l-4.2 2.5 1.7-5-4.2-3h5.5L12 5.5z" fill="#fde68a" opacity="0.55"/>
  </svg>`,

  /** Solid filled lightbulb – General Knowledge */
  cat_knowledge: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M12 2.5a7 7 0 00-4.5 12.2l.5 1.8h8l.5-1.8A7 7 0 0012 2.5z" fill="#c2410c"/>
    <circle cx="12" cy="9" r="3.5" fill="#fed7aa" opacity="0.6"/>
    <rect x="9.5" y="16.5" width="5" height="1.5" rx=".75" fill="#ea580c"/>
    <rect x="10" y="18.5" width="4" height="1.5" rx=".75" fill="#ea580c"/>
    <rect x="10.5" y="20.5" width="3" height="1.2" rx=".6" fill="#c2410c"/>
  </svg>`,

  /** Solid paw print – Animals */
  cat_animals: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <ellipse cx="9" cy="5" rx="2.5" ry="3" fill="#92400e"/>
    <ellipse cx="15" cy="5" rx="2.5" ry="3" fill="#92400e"/>
    <ellipse cx="4.5" cy="10.5" rx="2" ry="2.8" fill="#92400e"/>
    <ellipse cx="19.5" cy="10.5" rx="2" ry="2.8" fill="#92400e"/>
    <path d="M7.5 16.5c0-2.5 2-4.5 4.5-4.5s4.5 2 4.5 4.5c0 3-2 5-4.5 5s-4.5-2-4.5-5z" fill="#92400e"/>
    <ellipse cx="12" cy="17" rx="2.5" ry="2" fill="#b45309" opacity="0.5"/>
  </svg>`,

  /** Solid game controller with d-pad and buttons – Video Games */
  cat_games: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M7 9.5a5 5 0 00-5 5l1 4a2.5 2.5 0 004.7.8L9.5 17h5l1.8 2.3a2.5 2.5 0 004.7-.8l1-4a5 5 0 00-5-5H7z" fill="#6d28d9"/>
    <path d="M7 9.5h10a3 3 0 00-3-3H10a3 3 0 00-3 3z" fill="#5b21b6"/>
    <rect x="6.5" y="11.5" width="5" height="2" rx="1" fill="#c4b5fd"/>
    <rect x="8.5" y="9.5" width="2" height="5.5" rx="1" fill="#c4b5fd"/>
    <circle cx="16" cy="11.5" r="1.5" fill="#c4b5fd"/>
    <circle cx="16" cy="14.5" r="1.5" fill="#c4b5fd"/>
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
