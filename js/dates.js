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
