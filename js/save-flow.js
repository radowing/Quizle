// Signing in with a username and a 4-digit PIN: to save today's score, from the
// results, or just to say who is playing, from the settings. Also changing the
// PIN and signing out.

import { $, showScreen, showToast, escapeHtml, activeScreen } from './ui.js';
import { ACTIVE_USER_DAYS } from './config.js';
import { state } from './state.js';
import { getTodayKey } from './dates.js';
import { getSupabase, rpc, supabaseErrorMessage } from './supabase.js';
import * as storage from './storage.js';
import { syncStreak } from './progress.js';
import { renderStreak } from './render/header.js';
import { getIcon } from './icons.js';
import { syncReminder } from './reminder.js';
import { saveScore } from './score.js';

const PREVIEW_NO_SAVE_MSG = 'Preview mode: scores are not saved.';
const PIN_IDS      = ['pinD1', 'pinD2', 'pinD3', 'pinD4'];
const FIND_PIN_IDS = ['findPinD1', 'findPinD2', 'findPinD3', 'findPinD4'];
const REG_PIN_IDS  = ['regPinD1', 'regPinD2', 'regPinD3', 'regPinD4'];
const REG_CONF_IDS = ['regConD1', 'regConD2', 'regConD3', 'regConD4'];
const OLD_PIN_IDS  = ['oldPinD1', 'oldPinD2', 'oldPinD3', 'oldPinD4'];
const NEW_PIN_IDS  = ['newPinD1', 'newPinD2', 'newPinD3', 'newPinD4'];
const NEW_CONF_IDS = ['newConD1', 'newConD2', 'newConD3', 'newConD4'];

let selectedUser = null;
let isSaving     = false;     // signing in to save a score, not from the settings
let returnTo     = 'results'; // the screen to go back to
let callbacks    = {};        // see initSaveFlow

async function hashPIN(pin) {
  const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pin));
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

const getPinValue    = ids => ids.map(id => $(id).value).join('');
const clearPinInputs = ids => ids.forEach(id => { $(id).value = ''; });

function setupPinInputs(ids) {
  ids.forEach((id, i) => {
    const el = $(id);
    el.addEventListener('input', () => {
      el.value = el.value.replace(/\D/g, '').slice(-1);
      if (el.value && i < ids.length - 1) $(ids[i + 1]).focus();
    });
    el.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !el.value && i > 0) $(ids[i - 1]).focus();
    });
  });
}

function showSavePanel(name) {
  ['Loading', 'Users', 'Pin', 'Find', 'Register', 'ChangePin', 'Done'].forEach(p =>
    $(`savePanel${p}`).classList.add('hidden')
  );
  $(`savePanel${name}`).classList.remove('hidden');
  // Keyboard and screen reader users continue from the panel's main control
  const focusTarget = {
    Users: () => $('saveUserList').querySelector('button') || $('saveCreateBtn'),
    Done:  () => $('saveDoneMsg'),
  }[name]?.();
  focusTarget?.focus({ preventScroll: true });
}

function openFlow(title, { saving }) {
  const from = activeScreen();
  if (from !== 'saveScore') returnTo = from;
  isSaving = saving;
  $('saveTitle').textContent    = title;
  $('regSubmitBtn').textContent = registerLabel();
  showScreen('saveScore');
}

const registerLabel = () => (isSaving ? 'Create & Save Score' : 'Create Player');

/** From the results, for someone who isn't signed in. */
export async function openSaveFlow() {
  if (state.edition.preview) {
    showToast(PREVIEW_NO_SAVE_MSG, true);
    return;
  }
  openFlow('Save Score', { saving: true });
  await loadSaveUserList();
}

/** From the settings: sign in, or let someone else play. */
export async function openSwitchPlayer() {
  openFlow(storage.getSavedUser() ? 'Switch Player' : 'Sign In', { saving: false });
  await loadSaveUserList(); // the old player stays until the new one signs in
}

/** From the settings. */
export function openChangePin() {
  openFlow('Change PIN', { saving: false });
  $('changePinUsername').textContent = storage.getSavedUser().username;
  [OLD_PIN_IDS, NEW_PIN_IDS, NEW_CONF_IDS].forEach(clearPinInputs);
  $('changePinError').classList.add('hidden');
  showSavePanel('ChangePin');
  $('oldPinD1').focus();
}

/** From the settings. The progress of today's quiz stays on the device. */
export async function signOut() {
  storage.clearUser();
  renderStreak();
  syncReminder(); // it no longer knows who plays here
  showToast('Signed out');
  await callbacks.onPlayerChange();
}

/** The back button: to the screen the flow was opened from. */
function leaveFlow() {
  if (returnTo === 'results') callbacks.onShowResults();
  else if (returnTo === 'game') callbacks.onGame();
  else showScreen(returnTo);
}

async function loadSaveUserList() {
  showSavePanel('Loading');
  try {
    renderUserList(await fetchActiveUsers());
    showSavePanel('Users');
  } catch (e) {
    showToast(supabaseErrorMessage(e, "Couldn't load the players. Try again."), true);
    leaveFlow();
  }
}

async function fetchActiveUsers() {
  const rows = await rpc('active_users', { days: ACTIVE_USER_DAYS, today: getTodayKey() });
  return rows
    .map(r => ({ id: r.user_id, username: r.username }))
    .sort((a, b) => a.username.localeCompare(b.username, undefined, { sensitivity: 'base' }));
}

function renderUserList(users) {
  const list = $('saveUserList');
  list.innerHTML = '';
  if (!users.length) {
    list.innerHTML = '<p class="save-no-users">No active players yet.</p>';
    return;
  }
  users.forEach(user => {
    const btn = document.createElement('button');
    btn.className   = 'save-user-item';
    btn.textContent = user.username;
    btn.addEventListener('click', () => onSelectUser(user));
    list.appendChild(btn);
  });
}

function onSelectUser(user) {
  selectedUser = user;
  $('pinUsername').textContent = user.username;
  clearPinInputs(PIN_IDS);
  $('pinError').classList.add('hidden');
  showSavePanel('Pin');
  $('pinD1').focus();
}

function lockedMessage(lockedUntil) {
  const minutes = Math.max(1, Math.ceil((new Date(lockedUntil) - Date.now()) / 60000));
  return `Too many wrong PINs. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`;
}

/** Signs in the player picked from the list. */
function onLoginSubmit() {
  return signIn(selectedUser.username, {
    pinIds: PIN_IDS, errEl: $('pinError'), btn: $('pinSubmitBtn'), wrongMsg: 'Wrong PIN.',
  });
}

/** Signs in a player who typed their name because the list doesn't show them. */
function onFindSubmit() {
  const errEl    = $('findError');
  const username = $('findUsername').value.trim();
  if (!username) {
    errEl.textContent = 'Enter your name.';
    errEl.classList.remove('hidden');
    return;
  }
  // check_pin doesn't say whether the name or the PIN was wrong
  return signIn(username, {
    pinIds: FIND_PIN_IDS, errEl, btn: $('findSubmitBtn'), wrongMsg: 'Wrong name or PIN.',
  });
}

/** Checks the PIN typed in `pinIds` and, if it's right, signs the player in. */
async function signIn(username, { pinIds, errEl, btn, wrongMsg }) {
  const pin = getPinValue(pinIds);
  errEl.classList.add('hidden');
  if (pin.length < 4) {
    errEl.textContent = 'Enter all 4 digits.';
    errEl.classList.remove('hidden');
    return;
  }
  btn.disabled = true; btn.textContent = 'Checking…';
  try {
    // The PIN is checked in the database (check_pin); pin_hash is not readable
    const result = await rpc('check_pin', {
      p_username_normalized: username.toLowerCase(),
      p_pin_hash: await hashPIN(pin),
    });
    if (!result?.ok) {
      errEl.textContent = result?.locked_until ? lockedMessage(result.locked_until) : wrongMsg;
      errEl.classList.remove('hidden');
      clearPinInputs(pinIds);
      $(pinIds[0]).focus();
      return;
    }
    const user = { id: result.id, username: result.username };
    await onSignedIn(user);
  } catch (e) {
    showToast(supabaseErrorMessage(e, 'Something went wrong. Try again.'), true);
  } finally {
    btn.disabled = false; btn.textContent = 'Confirm';
  }
}

async function onRegisterSubmit() {
  const usernameRaw = $('regUsername').value.trim();
  const pin         = getPinValue(REG_PIN_IDS);
  const pinConfirm  = getPinValue(REG_CONF_IDS);
  const errEl       = $('regError');
  errEl.classList.add('hidden');
  const fail = msg => { errEl.textContent = msg; errEl.classList.remove('hidden'); };
  if (!usernameRaw)         return fail('Enter a name.');
  if (!/^\d{4}$/.test(pin)) return fail('PIN must be exactly 4 digits.');
  if (pin !== pinConfirm)   return fail("PINs don't match.");
  const usernameNormalized = usernameRaw.toLowerCase();
  const btn = $('regSubmitBtn');
  btn.disabled = true; btn.textContent = 'Creating…';
  try {
    const { data: existing } = await (await getSupabase())
      .from('users').select('id').eq('username_normalized', usernameNormalized).maybeSingle();
    if (existing) return fail('That name is taken.');
    const pin_hash = await hashPIN(pin);
    const { data: newUser, error } = await (await getSupabase())
      .from('users')
      .insert({ username: usernameRaw, username_normalized: usernameNormalized, pin_hash, created_at: new Date().toISOString() })
      .select('id, username').single();
    if (error) throw error;
    await onSignedIn(newUser);
  } catch (e) {
    if (errEl.classList.contains('hidden')) showToast(supabaseErrorMessage(e, "Couldn't create the player. Try again."), true);
  } finally {
    btn.disabled = false; btn.textContent = registerLabel();
  }
}

async function onChangePinSubmit() {
  const errEl = $('changePinError');
  const fail  = msg => { errEl.textContent = msg; errEl.classList.remove('hidden'); };
  const [oldPin, newPin, confirmation] = [OLD_PIN_IDS, NEW_PIN_IDS, NEW_CONF_IDS].map(getPinValue);
  errEl.classList.add('hidden');
  if (oldPin.length < 4 || newPin.length < 4) return fail('Enter all 4 digits.');
  if (newPin !== confirmation) return fail("The new PINs don't match.");

  const user = storage.getSavedUser();
  const btn  = $('changePinSubmitBtn');
  btn.disabled = true; btn.textContent = 'Changing…';
  try {
    const result = await rpc('change_pin', {
      p_username_normalized: user.username.toLowerCase(),
      p_pin_hash:     await hashPIN(oldPin),
      p_new_pin_hash: await hashPIN(newPin),
    });
    if (!result?.ok) {
      fail(result?.locked_until ? lockedMessage(result.locked_until) : 'Wrong current PIN.');
      clearPinInputs(OLD_PIN_IDS);
      $(OLD_PIN_IDS[0]).focus();
      return;
    }
    leaveFlow();
    showToast('PIN changed');
  } catch (e) {
    showToast(supabaseErrorMessage(e, "Couldn't change the PIN. Try again."), true);
  } finally {
    btn.disabled = false; btn.textContent = 'Change PIN';
  }
}

/** Remembers the player, and then does what the flow was opened for. */
async function onSignedIn(user) {
  storage.saveUser(user);
  syncReminder(); // the player on this device may have changed
  showSavePanel('Loading');
  if (isSaving) {
    await saveAndShow(user);
    return;
  }
  await syncStreak(user);
  // Loads the day again: they may have played it on another device already
  await callbacks.onPlayerChange();
  showToast(`Playing as ${user.username}`);
}

async function saveAndShow(user) {
  try {
    const { isNew, score } = await saveScore(user);
    showSaveDone(isNew, user, score);
  } catch (e) {
    showToast(supabaseErrorMessage(e, 'Could not save score. Try again.'), true);
    callbacks.onShowResults();
  }
}

function showSaveDone(isNew, user, score) {
  $('saveDoneIcon').innerHTML = isNew ? getIcon('celebration') : getIcon('clipboard');
  $('saveDoneIcon').classList.add('icon-slot');
  const name = `<strong>${escapeHtml(user.username)}</strong>`;
  $('saveDoneMsg').innerHTML = isNew
    ? `Score saved! ${name} scored <strong>${score}/${state.totalQ}</strong> today.`
    : `You've already saved a score today, ${name}.`;
  showSavePanel('Done');
}

/** Redraws the done-panel icon in the current icon pack. */
export function refreshSaveDoneIcon() {
  const el = $('saveDoneIcon');
  if (el && el.innerHTML) {
    const isSuccess = el.innerHTML.includes('celebration') || el.innerHTML.includes('🎉');
    el.innerHTML = isSuccess ? getIcon('celebration') : getIcon('clipboard');
  }
}

/**
 * Wires the flow's buttons and PIN inputs. `onShowResults`, `onGame` and
 * `onOpenLeaderboard` open those screens; `onPlayerChange` loads the day again
 * for whoever plays now.
 */
export function initSaveFlow(options) {
  callbacks = options;
  $('saveBackBtn').addEventListener('click', leaveFlow);
  $('changePinSubmitBtn').addEventListener('click', onChangePinSubmit);
  $('saveFindBtn').addEventListener('click', () => {
    $('findUsername').value = '';
    clearPinInputs(FIND_PIN_IDS);
    $('findError').classList.add('hidden');
    showSavePanel('Find');
    $('findUsername').focus();
  });
  $('saveCreateBtn').addEventListener('click', () => {
    $('regUsername').value = '';
    clearPinInputs(REG_PIN_IDS);
    clearPinInputs(REG_CONF_IDS);
    $('regError').classList.add('hidden');
    showSavePanel('Register');
    $('regUsername').focus();
  });
  $('pinSubmitBtn').addEventListener('click', onLoginSubmit);
  $('pinBackBtn').addEventListener('click', () => showSavePanel('Users'));
  $('findSubmitBtn').addEventListener('click', onFindSubmit);
  $('findBackBtn').addEventListener('click', () => showSavePanel('Users'));
  $('regSubmitBtn').addEventListener('click', onRegisterSubmit);
  $('regBackBtn').addEventListener('click', () => showSavePanel('Users'));
  $('saveDoneLbBtn').addEventListener('click', callbacks.onOpenLeaderboard);

  [PIN_IDS, FIND_PIN_IDS, REG_PIN_IDS, REG_CONF_IDS, OLD_PIN_IDS, NEW_PIN_IDS, NEW_CONF_IDS].forEach(setupPinInputs);
}
