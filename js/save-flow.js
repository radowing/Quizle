// Save-score flow: pick or create a player (username + 4-digit PIN) and
// store today's score in Supabase.

import { $, showScreen, showToast, escapeHtml } from './ui.js';
import { ACTIVE_USER_DAYS } from './config.js';
import { state, countCorrect, buildAnswersFromScore } from './state.js';
import { getTodayKey } from './dates.js';
import { getSupabase, rpc, supabaseErrorMessage } from './supabase.js';
import * as storage from './storage.js';
import { hasSavedToday, syncStreak } from './progress.js';
import { getIcon } from './icons.js';
import { syncReminder } from './reminder.js';
import { preloadLeaderboards } from './leaderboard.js';

const PREVIEW_NO_SAVE_MSG = 'Preview mode: scores are not saved.';
const PIN_IDS      = ['pinD1', 'pinD2', 'pinD3', 'pinD4'];
const FIND_PIN_IDS = ['findPinD1', 'findPinD2', 'findPinD3', 'findPinD4'];
const REG_PIN_IDS  = ['regPinD1', 'regPinD2', 'regPinD3', 'regPinD4'];
const REG_CONF_IDS = ['regConD1', 'regConD2', 'regConD3', 'regConD4'];

let selectedUser = null;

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
  ['Loading', 'Identity', 'Users', 'Pin', 'Find', 'Register', 'Done'].forEach(p =>
    $(`savePanel${p}`).classList.add('hidden')
  );
  $(`savePanel${name}`).classList.remove('hidden');
  // Keyboard and screen reader users continue from the panel's main control
  const focusTarget = {
    Identity: () => $('saveConfirmBtn'),
    Users:    () => $('saveUserList').querySelector('button') || $('saveCreateBtn'),
    Done:     () => $('saveDoneMsg'),
  }[name]?.();
  focusTarget?.focus({ preventScroll: true });
}

export async function openSaveFlow() {
  if (state.edition.preview) {
    showToast(PREVIEW_NO_SAVE_MSG, true);
    return;
  }
  showScreen('saveScore');
  // Block re-saving once a score is already locked in for today
  if (hasSavedToday()) {
    showSaveDone(false, storage.getSavedUser() || { username: '' }, 0);
    return;
  }
  const savedUser = storage.getSavedUser();
  if (savedUser) {
    $('saveIdentityName').textContent = savedUser.username;
    showSavePanel('Identity');
    return;
  }
  await loadSaveUserList();
}

async function loadSaveUserList() {
  showSavePanel('Loading');
  try {
    renderUserList(await fetchActiveUsers());
    showSavePanel('Users');
  } catch (e) {
    showToast(supabaseErrorMessage(e, "Couldn't load the players. Try again."), true);
    showScreen('results');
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

/** Checks the PIN typed in `pinIds` and, if it's right, remembers the player and saves the score. */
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
    storage.saveUser(user);
    await trySaveScore(user);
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
    storage.saveUser(newUser);
    await trySaveScore(newUser);
  } catch (e) {
    if (errEl.classList.contains('hidden')) showToast(supabaseErrorMessage(e, "Couldn't create the player. Try again."), true);
  } finally {
    btn.disabled = false; btn.textContent = 'Create & Save Score';
  }
}

async function trySaveScore(user) {
  if (state.edition.preview) {
    showToast(PREVIEW_NO_SAVE_MSG, true);
    showScreen('results');
    return;
  }
  showSavePanel('Loading');
  // The day the answers belong to, even if midnight has passed since the page loaded
  const today = state.todayKey;
  try {
    const { data: existing } = await (await getSupabase())
      .from('scores').select('id, score').eq('user_id', user.id).eq('played_at', today).maybeSingle();
    if (existing) {
      // Score already exists — sync the DB value locally so the results screen
      // shows the real score, not whatever was scored in a re-play on this device.
      state.answers = buildAnswersFromScore(existing.score, state.totalCats, state.qPerCat);
      storage.markSaved(today);
      storage.markCrossDevice(today);
      storage.storeAnswers(today, state.answers);
      await syncStreak(user, today); // the player may be new on this device
      showSaveDone(false, user, 0);
      return;
    }
    const totalCorrect = countCorrect(state.answers);
    const { error } = await (await getSupabase())
      .from('scores').insert({ user_id: user.id, score: totalCorrect, played_at: today });
    if (error) throw error;
    storage.markSaved(today);
    preloadLeaderboards({ fresh: true }); // with the new score, for "View Leaderboard"
    await syncStreak(user, today); // now that the user is confirmed logged in
    showSaveDone(true, user, totalCorrect);
  } catch (e) {
    showToast(supabaseErrorMessage(e, 'Could not save score. Try again.'), true);
    showScreen('results');
  }
}

function showSaveDone(success, user, score) {
  syncReminder(); // the player on this device may have changed
  $('saveDoneIcon').innerHTML = success ? getIcon('celebration') : getIcon('clipboard');
  $('saveDoneIcon').classList.add('icon-slot');
  const nameHtml = user.username ? `, <strong>${escapeHtml(user.username)}</strong>` : '';
  $('saveDoneMsg').innerHTML = success
    ? `Score saved! <strong>${escapeHtml(user.username)}</strong> scored <strong>${score}/${state.totalQ}</strong> today.`
    : `You've already saved a score today${nameHtml}.`;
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

/** Wires the save-flow buttons and PIN inputs. */
export function initSaveFlow({ onShowResults, onOpenLeaderboard }) {
  $('btnSaveScore').addEventListener('click', openSaveFlow);
  $('saveBackBtn').addEventListener('click', onShowResults);
  $('saveConfirmBtn').addEventListener('click', () => trySaveScore(storage.getSavedUser()));
  $('saveSwitchBtn').addEventListener('click', loadSaveUserList); // the old player stays until the new one signs in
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
  $('saveDoneLbBtn').addEventListener('click', onOpenLeaderboard);

  setupPinInputs(PIN_IDS);
  setupPinInputs(FIND_PIN_IDS);
  setupPinInputs(REG_PIN_IDS);
  setupPinInputs(REG_CONF_IDS);
}
