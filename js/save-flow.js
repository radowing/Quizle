// Save-score flow: pick or create a player (username + 4-digit PIN) and
// store today's score in Supabase.

import { $, showScreen, showToast, escapeHtml } from './ui.js';
import { ACTIVE_USER_DAYS } from './config.js';
import { state, countCorrect, buildAnswersFromScore } from './state.js';
import { getTodayKey } from './dates.js';
import { getSupabase, rpc, supabaseErrorMessage } from './supabase.js';
import * as storage from './storage.js';
import { hasSavedToday, updateStreakInSupabase } from './progress.js';
import { renderLbUserChip } from './leaderboard.js';
import { getIcon } from './icons.js';

const PREVIEW_NO_SAVE_MSG = 'Preview mode: scores are not saved.';
const PIN_IDS      = ['pinD1', 'pinD2', 'pinD3', 'pinD4'];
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
  ['Loading', 'Identity', 'Users', 'Pin', 'Register', 'Done'].forEach(p =>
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
    showToast(supabaseErrorMessage(e, 'Failed to load users. Try again.'), true);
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

async function onLoginSubmit() {
  const pin   = getPinValue(PIN_IDS);
  const errEl = $('pinError');
  if (pin.length < 4) {
    errEl.textContent = 'Enter all 4 digits.';
    errEl.classList.remove('hidden');
    return;
  }
  const btn = $('pinSubmitBtn');
  btn.disabled = true; btn.textContent = 'Checking…';
  try {
    // The PIN is checked in the database (check_pin); pin_hash is not readable
    const result = await rpc('check_pin', {
      p_username_normalized: selectedUser.username.toLowerCase(),
      p_pin_hash: await hashPIN(pin),
    });
    if (!result?.ok) {
      errEl.textContent = result?.locked_until ? lockedMessage(result.locked_until) : 'Wrong PIN.';
      errEl.classList.remove('hidden');
      clearPinInputs(PIN_IDS);
      $('pinD1').focus();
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
  if (!usernameRaw)         return fail('Please enter a username.');
  if (!/^\d{4}$/.test(pin)) return fail('PIN must be exactly 4 digits.');
  if (pin !== pinConfirm)   return fail("PINs don't match.");
  const usernameNormalized = usernameRaw.toLowerCase();
  const btn = $('regSubmitBtn');
  btn.disabled = true; btn.textContent = 'Creating…';
  try {
    const { data: existing } = await (await getSupabase())
      .from('users').select('id').eq('username_normalized', usernameNormalized).maybeSingle();
    if (existing) return fail('Username already taken.');
    const pin_hash = await hashPIN(pin);
    const { data: newUser, error } = await (await getSupabase())
      .from('users')
      .insert({ username: usernameRaw, username_normalized: usernameNormalized, pin_hash, created_at: new Date().toISOString() })
      .select('id, username').single();
    if (error) throw error;
    storage.saveUser(newUser);
    await trySaveScore(newUser);
  } catch (e) {
    if (errEl.classList.contains('hidden')) showToast(supabaseErrorMessage(e, 'Registration failed. Try again.'), true);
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
      showSaveDone(false, user, 0);
      return;
    }
    const totalCorrect = countCorrect(state.answers);
    const { error } = await (await getSupabase())
      .from('scores').insert({ user_id: user.id, score: totalCorrect, played_at: today });
    if (error) throw error;
    storage.markSaved(today);
    await updateStreakInSupabase(user); // sync streak now that the user is confirmed logged in
    showSaveDone(true, user, totalCorrect);
  } catch (e) {
    showToast(supabaseErrorMessage(e, 'Could not save score. Try again.'), true);
    showScreen('results');
  }
}

function showSaveDone(success, user, score) {
  $('saveDoneIcon').innerHTML = success ? getIcon('celebration') : getIcon('clipboard');
  $('saveDoneIcon').classList.add('icon-slot');
  const nameHtml = user.username ? `, <strong>${escapeHtml(user.username)}</strong>` : '';
  $('saveDoneMsg').innerHTML = success
    ? `Score saved! <strong>${escapeHtml(user.username)}</strong> scored <strong>${score}/${state.totalQ}</strong> today.`
    : `You've already saved a score today${nameHtml}.`;
  renderLbUserChip();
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
  $('saveBackBtn').addEventListener('click', () => showScreen('results'));
  $('saveConfirmBtn').addEventListener('click', () => trySaveScore(storage.getSavedUser()));
  $('saveSwitchBtn').addEventListener('click', async () => { storage.clearUser(); await loadSaveUserList(); });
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
  $('regSubmitBtn').addEventListener('click', onRegisterSubmit);
  $('regBackBtn').addEventListener('click', () => showSavePanel('Users'));
  $('saveDoneLbBtn').addEventListener('click', onOpenLeaderboard);
  $('saveDoneResultsBtn').addEventListener('click', onShowResults);

  setupPinInputs(PIN_IDS);
  setupPinInputs(REG_PIN_IDS);
  setupPinInputs(REG_CONF_IDS);
}
