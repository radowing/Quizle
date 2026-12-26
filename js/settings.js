// Settings menu in the header: theme, icon pack and who is playing.

import { $ } from './ui.js';
import * as storage from './storage.js';
import { AVAILABLE_PACKS, getActivePack, setIconPack, getIcon } from './icons.js';

const PACK_LABELS = {
  'emoji':        'Emoji',
  'sketch':       'Sketch',
  '2-tone-color': 'Two-tone color',
  '2-tone':       'Two-tone',
  'filled':       'Filled',
};

// ── Open and close ────────────────────────────────────────
const isOpen = () => !$('settingsMenu').classList.contains('hidden');

function toggleMenu(open) {
  if (open) renderPlayer();
  $('settingsMenu').classList.toggle('hidden', !open);
  $('settingsBtn').setAttribute('aria-expanded', String(open));
}

/** Closes the menu when a click or the focus lands outside it. */
function closeFromOutside(e) {
  if (isOpen() && !$('settings').contains(e.target)) toggleMenu(false);
}

function onEscape(e) {
  if (e.key !== 'Escape' || !isOpen()) return;
  toggleMenu(false);
  $('settingsBtn').focus();
}

/** Read on every open, so it follows sign-in and "Switch user". */
function renderPlayer() {
  const user = storage.getSavedUser();
  $('settingsPlayer').classList.toggle('hidden', !user);
  $('settingsPlayerName').textContent = user?.username ?? '';
}

// ── Theme ─────────────────────────────────────────────────
function initTheme() {
  const isDark = storage.isDarkTheme();
  document.body.classList.toggle('dark', isDark);
  $(isDark ? 'themeDark' : 'themeLight').checked = true;
  $('themeOptions').addEventListener('change', e => {
    const dark = e.target.value === 'dark';
    document.body.classList.toggle('dark', dark);
    storage.storeDarkTheme(dark);
  });
}

// ── Icon packs ────────────────────────────────────────────
function initPacks(onPackChange) {
  $('packOptions').innerHTML = AVAILABLE_PACKS.map(pack => `
    <label class="settings-option">
      <input type="radio" name="iconPack" value="${pack}" aria-label="${PACK_LABELS[pack]}"${pack === getActivePack() ? ' checked' : ''}>
      <span class="settings-choice settings-choice--pack icon-slot">${getIcon('trophy', { pack })}</span>
    </label>`).join('');
  $('packOptions').addEventListener('change', e => {
    setIconPack(e.target.value);
    onPackChange();
  });
}

/** Applies the remembered theme and wires the menu; `onPackChange` redraws the page's icons. */
export function initSettings({ onPackChange }) {
  initTheme();
  initPacks(onPackChange);
  $('settingsBtn').addEventListener('click', () => toggleMenu(!isOpen()));
  document.addEventListener('click', closeFromOutside);
  document.addEventListener('focusin', closeFromOutside);
  document.addEventListener('keydown', onEscape);
}
