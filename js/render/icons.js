// Fills the static icon slots in index.html. Called on load and whenever
// the icon pack changes.

import { getIcon } from '../icons.js';

const SLOTS = {
  uiStreakIcon:     'streak',
  leaderboardBtn:   'trophy',
  statsBtn:         'stats',
  settingsBtn:      'settings',
  uiStats1:         'stats',
  statsBackBtn:     'back',
  uiCelebration1:   'celebration',
  uiCelebration2:   'celebration',
  uiTrophy1:        'trophy',
  uiTrophy2:        'trophy',
  uiUser1:          'user',
  uiTrophy3:        'trophy',
  uiPlayIcon:       'play',
  uiShareIcon:      'share',
  iconSparkle:      'sparkles',
  lbBackBtn:        'back',
  lbPastBackBtn:    'back',
  saveBackBtn:      'back',
};

export function injectUIIcons() {
  for (const [id, key] of Object.entries(SLOTS)) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = getIcon(key);
  }
}
