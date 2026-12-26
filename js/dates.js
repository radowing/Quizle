// Date helpers on "YYYY-MM-DD" strings. Pure functions with no DOM access,
// shared by the app and the Node scripts (scripts/lib/questions-store.js).

export const APP_TIMEZONE = 'Europe/Athens';
const MS_PER_DAY = 86_400_000;

const toUTC = dateStr => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

/** Today's "YYYY-MM-DD" in Europe/Athens, so all players share the same day. */
export function getTodayKey(now = new Date(), timeZone = APP_TIMEZONE) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const get = type => parts.find(p => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Whole minutes, rounded up, until the day changes in Europe/Athens. */
export function minutesToNextDay(now = new Date()) {
  const tomorrow = addDaysToDateStr(getTodayKey(now), 1);
  // Midnight there is 21:00 or 22:00 UTC, depending on summer time
  const midnight = [3, 2]
    .map(offset => toUTC(tomorrow).getTime() - offset * 3_600_000)
    .find(t => getTodayKey(new Date(t)) === tomorrow);
  return Math.ceil((midnight - now.getTime()) / 60_000);
}

/** "5h 12m", or "12m" under an hour. */
export function formatMinutes(minutes) {
  const h = Math.floor(minutes / 60);
  return h ? `${h}h ${minutes % 60}m` : `${minutes}m`;
}

/** Adds a signed number of days. */
export function addDaysToDateStr(dateStr, days) {
  const date = toUTC(dateStr);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Whole days from `fromStr` to `toStr` (negative if `toStr` is earlier). */
export function daysBetween(fromStr, toStr) {
  return (toUTC(toStr) - toUTC(fromStr)) / MS_PER_DAY;
}

/** The Monday of the week (Monday–Sunday) that contains the date. */
export function getMondayOfDateStr(dateStr) {
  const date = toUTC(dateStr);
  const day  = date.getUTCDay(); // 0 = Sunday
  date.setUTCDate(date.getUTCDate() + (day === 0 ? -6 : 1 - day));
  return date.toISOString().slice(0, 10);
}

const toLocal = dateStr => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** "Mar 10, 2026" */
export function formatDateLabel(dateStr) {
  return toLocal(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** "Mar 9 – Mar 15" */
export function formatWeekRange(mondayStr, sundayStr) {
  const fmt = str => toLocal(str).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${fmt(mondayStr)} – ${fmt(sundayStr)}`;
}
