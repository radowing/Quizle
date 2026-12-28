// Settings menu in the header: theme, icon pack, daily reminder and who is playing.

import { $ } from './ui.js';
import * as storage from './storage.js';
import { AVAILABLE_PACKS, getActivePack, setIconPack, getPackPreview } from './icons.js';
import { initReminder, renderReminder } from './reminder.js';

const PACK_LABELS = {
  fluent: 'Fluent',
  arcade: 'Arcade',
  crayon: 'Crayon',
  tiles:  'Tiles',
  mono:   'Mono',
  emoji:  'Emoji',
};

// ── Open and close ────────────────────────────────────────
const isOpen = () => !$('settingsMenu').classList.contains('hidden');

let closeWatcher = null; // Android's back button closes the menu and stays on the screen

function toggleMenu(open) {
  closeWatcher?.destroy();
  closeWatcher = null;
  if (open && 'CloseWatcher' in window) {
    closeWatcher = new CloseWatcher();
    closeWatcher.onclose = () => toggleMenu(false);
  }
  if (open) {
    renderPlayer();
    renderReminder();
  }
  $('settingsMenu').classList.toggle('hidden', !open);
  $('settingsBtn').setAttribute('aria-expanded', String(open));
}

export const closeSettings = () => toggleMenu(false);

/** Closes the menu when a click or the focus lands outside it. */
function closeFromOutside(e) {
  if (isOpen() && !$('settings').contains(e.target)) toggleMenu(false);
}

function onEscape(e) {
  if (e.key !== 'Escape' || !isOpen()) return;
  toggleMenu(false);
  $('settingsBtn').focus();
}

/** Read on every open, so it follows signing in and out. */
function renderPlayer() {
  const user = storage.getSavedUser();
  $('settingsPlayerName').textContent = user?.username ?? '';
  for (const id of ['settingsPlayer', 'switchPlayerBtn', 'changePinBtn', 'signOutBtn']) $(id).classList.toggle('hidden', !user);
  $('signInBtn').classList.toggle('hidden', !!user);
}

// ── Theme ─────────────────────────────────────────────────
const BAR_COLORS = { light: '#ffffff', dark: '#1c1c1a' }; // the header's; index.html sets the first one

function applyTheme(dark) {
  document.body.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]').content = dark ? BAR_COLORS.dark : BAR_COLORS.light;
}

function initTheme() {
  const isDark = storage.isDarkTheme();
  applyTheme(isDark);
  $(isDark ? 'themeDark' : 'themeLight').checked = true;
  $('themeOptions').addEventListener('change', e => {
    const dark = e.target.value === 'dark';
    applyTheme(dark);
    storage.storeDarkTheme(dark);
  });
}

// ── Icon packs ────────────────────────────────────────────
function initPacks(onPackChange) {
  $('packOptions').innerHTML = AVAILABLE_PACKS.map(pack => `
    <label class="settings-option">
      <input type="radio" name="iconPack" value="${pack}"${pack === getActivePack() ? ' checked' : ''}>
      <span class="settings-choice settings-choice--pack">
        <span class="settings-pack-icon icon-slot">${getPackPreview(pack)}</span>${PACK_LABELS[pack]}
      </span>
    </label>`).join('');
  $('packOptions').addEventListener('change', e => {
    setIconPack(e.target.value);
    onPackChange();
  });
}

/**
 * Applies the remembered theme and wires the menu. `onPackChange` redraws the
 * page's icons; the others open or do what their button says.
 */
export function initSettings({ onPackChange, onSwitchPlayer, onChangePin, onSignOut }) {
  initTheme();
  initPacks(onPackChange);
  initReminder();
  $('settingsBtn').addEventListener('click', () => toggleMenu(!isOpen()));
  for (const [id, action] of [
    ['signInBtn', onSwitchPlayer], ['switchPlayerBtn', onSwitchPlayer], ['changePinBtn', onChangePin], ['signOutBtn', onSignOut],
  ]) {
    $(id).addEventListener('click', () => { toggleMenu(false); action(); });
  }
  document.addEventListener('click', closeFromOutside);
  document.addEventListener('focusin', closeFromOutside);
  document.addEventListener('keydown', onEscape);
}
