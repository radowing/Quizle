// Daily reminder: the switch in the settings and this device's push
// subscription. supabase/functions/daily-reminder sends the notifications and
// sw.js shows them.

import { $, showToast } from './ui.js';
import { VAPID_PUBLIC_KEY } from './config.js';
import { getTodayKey } from './dates.js';
import { rpc } from './supabase.js';
import * as storage from './storage.js';

const NOTES = {
  ready:       "Every day at 20:00 (Greek time), only if you haven't played yet.",
  iphone:      'On iPhone, add Quizle to your Home Screen first: tap Share, then “Add to Home Screen”, and open it from there.',
  blocked:     "Notifications are blocked for Quizle. Allow them in your browser's site settings, then try again.",
  unsupported: "This browser can't show notifications.",
};

/** What this device can do; everything but "ready" disables the switch. */
function deviceStatus() {
  const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); // iPads say they're Macs
  const isInstalled = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (isApple && !isInstalled) return 'iphone';
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return 'unsupported';
  return Notification.permission === 'denied' ? 'blocked' : 'ready';
}

/** Read every time the menu opens, because the permission can change outside the app. */
export function renderReminder() {
  const status = deviceStatus();
  const input  = $('reminderSwitch');
  input.checked  = status === 'ready' && storage.isReminderOn();
  input.disabled = status !== 'ready';
  $('reminderNote').textContent = NOTES[status];
}

/** This device's subscription: the existing one, or a new one. */
async function subscribe() {
  await navigator.serviceWorker.register('/sw.js');
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: VAPID_PUBLIC_KEY });
}

/** Tells the database who plays on this device and whether today's quiz is done. */
async function register() {
  const { endpoint } = await subscribe();
  const today = getTodayKey();
  await rpc('save_push_subscription', {
    p_endpoint:    endpoint,
    p_user_id:     storage.getSavedUser()?.id?.toString() ?? null,
    p_last_played: storage.isFinished(today) ? today : null,
  });
}

async function turnOn() {
  // First, straight from the tap: Safari ignores it otherwise
  if (await Notification.requestPermission() !== 'granted') return;
  await register();
  storage.storeReminder(true);
}

async function turnOff() {
  storage.storeReminder(false);
  const registration = await navigator.serviceWorker.getRegistration('/');
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  await subscription.unsubscribe();
  // Best effort: the push service reports the device as gone anyway
  await rpc('delete_push_subscription', { p_endpoint: subscription.endpoint })
    .catch(e => console.warn('Could not delete the push subscription:', e));
}

async function onToggle() {
  const input = $('reminderSwitch');
  const on    = input.checked;
  input.disabled = true;
  try {
    await (on ? turnOn() : turnOff());
  } catch (e) {
    console.error('Daily reminder:', e);
    showToast(`Couldn't turn ${on ? 'on' : 'off'} the reminder. Try again.`, true);
  }
  renderReminder();
  if (!input.disabled) input.focus({ preventScroll: true }); // disabling it dropped the focus
}

/** Keeps the database up to date on devices with the reminder on. Never throws. */
export async function syncReminder() {
  if (!storage.isReminderOn() || deviceStatus() !== 'ready') return;
  try {
    await register();
  } catch (e) {
    console.warn('Could not update the daily reminder:', e);
  }
}

export function initReminder() {
  $('reminderSwitch').addEventListener('change', onToggle);
}
