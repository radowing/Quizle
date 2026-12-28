// Everything the app keeps in localStorage.

const PREFIX = 'quizle_';
const KEYS = {
  answers:     day => `${PREFIX}answers_${day}`,
  finished:    day => `${PREFIX}finished_${day}`,
  saved:       day => `${PREFIX}saved_${day}`,       // score saved to Supabase
  crossDevice: day => `${PREFIX}crossdevice_${day}`, // whose score it is, saved from another device
  streak:      'quizle_streak',
  streakLast:  'quizle_streak_last',
  streakOwner: 'quizle_streak_user',                // whose streak it is: a user id, or '' for nobody signed in
  user:        'quizle_user',
  dayCats:     'quizle_day_categories',             // { day: [category names] } for stats
  dark:        'quizle_dark',
  version:     'quizle_version',
  iconPack:    'activeIconPack',
  pending:     'quizle_pending_saves',              // { day: user id }: finished, but not saved to Supabase yet
  reminder:    'quizle_reminder',                   // daily reminder on for this device
};

// ── Day progress ──────────────────────────────────────────
export function loadAnswers(day) {
  const raw = localStorage.getItem(KEYS.answers(day));
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export const storeAnswers = (day, answers) => localStorage.setItem(KEYS.answers(day), JSON.stringify(answers));

export const isFinished      = day => !!localStorage.getItem(KEYS.finished(day));
export const markFinished    = day => localStorage.setItem(KEYS.finished(day), '1');
export const isSaved         = day => !!localStorage.getItem(KEYS.saved(day));
export const isCrossDevice   = day => !!localStorage.getItem(KEYS.crossDevice(day));
export const markCrossDevice = (day, userId) => localStorage.setItem(KEYS.crossDevice(day), userId);

export function markSaved(day) {
  localStorage.setItem(KEYS.saved(day), '1');
  const pending = loadPendingSaves();
  delete pending[day];
  localStorage.setItem(KEYS.pending, JSON.stringify(pending));
}

/** Scores that still have to reach Supabase: { day: user id }. */
export function loadPendingSaves() {
  try { return JSON.parse(localStorage.getItem(KEYS.pending) || '{}') || {}; } catch { return {}; }
}

export const addPendingSave = (day, userId) =>
  localStorage.setItem(KEYS.pending, JSON.stringify({ ...loadPendingSaves(), [day]: userId }));

/**
 * Forgets a day that was only marked as played because its score came from
 * another player's other device, so whoever plays here now can play it.
 */
export function forgetOthersDay(day) {
  const owner = localStorage.getItem(KEYS.crossDevice(day));
  if (!owner || owner === '1' || owner === getUserId()) return; // '1': from before v22
  for (const key of ['answers', 'finished', 'saved', 'crossDevice']) localStorage.removeItem(KEYS[key](day));
}

const FINISHED_KEY = new RegExp(`^${PREFIX}finished_(\\d{4}-\\d{2}-\\d{2})$`);

/** Every day finished on this device, oldest first. */
export function finishedDays() {
  const days = [];
  for (let i = 0; i < localStorage.length; i++) {
    const day = localStorage.key(i)?.match(FINISHED_KEY)?.[1];
    if (day) days.push(day);
  }
  return days.sort();
}

// ── Category names per day (for stats) ───────────────────
export function loadDayCategories() {
  try { return JSON.parse(localStorage.getItem(KEYS.dayCats) || '{}') || {}; } catch { return {}; }
}

export const storeDayCategories = map => localStorage.setItem(KEYS.dayCats, JSON.stringify(map));

export function rememberDayCategories(day, names) {
  const map = loadDayCategories();
  map[day] = names;
  storeDayCategories(map);
}

// ── Streak ────────────────────────────────────────────────
export function loadStreak() {
  return {
    streak:      parseInt(localStorage.getItem(KEYS.streak) || '0', 10),
    streak_last: localStorage.getItem(KEYS.streakLast),
    owner:       localStorage.getItem(KEYS.streakOwner) ?? '',
  };
}

export function storeStreak({ streak, streak_last: streakLast }, owner) {
  localStorage.setItem(KEYS.streakOwner, owner);
  localStorage.setItem(KEYS.streak, String(streak));
  if (streakLast) localStorage.setItem(KEYS.streakLast, streakLast);
  else localStorage.removeItem(KEYS.streakLast);
}

/** Streaks from before v21 don't say whose they are: they belong to whoever is signed in. */
export function claimOldStreak() {
  if (localStorage.getItem(KEYS.streakOwner) === null) localStorage.setItem(KEYS.streakOwner, getUserId());
}

// ── Signed-in user ────────────────────────────────────────
export function getSavedUser() {
  try {
    const raw = localStorage.getItem(KEYS.user);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export const saveUser = user => localStorage.setItem(KEYS.user, JSON.stringify({ id: user.id, username: user.username }));

export const clearUser = () => localStorage.removeItem(KEYS.user);

/** The signed-in player's id as text, or '' when nobody is. */
export const getUserId = () => String(getSavedUser()?.id ?? '');

// ── Preferences and app version ──────────────────────────
export const isDarkTheme    = () => localStorage.getItem(KEYS.dark) === '1';
export const storeDarkTheme = dark => localStorage.setItem(KEYS.dark, dark ? '1' : '0');
export const loadIconPack   = () => localStorage.getItem(KEYS.iconPack);
export const storeIconPack  = pack => localStorage.setItem(KEYS.iconPack, pack);
export const isReminderOn   = () => localStorage.getItem(KEYS.reminder) === '1';
export const storeReminder  = on => localStorage.setItem(KEYS.reminder, on ? '1' : '0');
export const loadVersion    = () => localStorage.getItem(KEYS.version);
export const storeVersion   = v => localStorage.setItem(KEYS.version, v);
export const clearAll       = () => localStorage.clear();
