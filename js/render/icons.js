// Fills the static icon slots in index.html. Called on load and whenever
// the icon pack changes.

import { getIcon } from '../icons.js';

const SLOTS = {
  uiStreakIcon:     'streak',
  styleIcon:        'sparkles',
  leaderboardBtn:   'trophy',
  statsBtn:         'stats',
  uiStats1:         'stats',
  uiStats2:         'stats',
  iconBackStats:    'back',
  uiCelebration1:   'celebration',
  uiCelebration2:   'celebration',
  uiTrophy1:        'trophy',
  uiTrophy2:        'trophy',
  uiUser1:          'user',
  uiTrophy3:        'trophy',
  uiPlayIcon:       'play',
  uiShareIcon:      'share',
  iconSparkle:      'sparkle',
  iconBackLb:       'back',
  iconBackLbPast:   'back',
  iconBackSave:     'back',
  iconBackPin:      'back',
  iconBackReg:      'back',
  iconBackSaveDone: 'back',
};

export function injectUIIcons() {
  const icons = {
    ...SLOTS,
    themeIcon: document.body.classList.contains('dark') ? 'theme_dark' : 'theme_light',
  };
  for (const [id, key] of Object.entries(icons)) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = getIcon(key);
  }
}
