// Saving the day's score: by itself for a signed-in player, or at the end of
// the save flow for everyone else.

import { state, countCorrect, buildAnswersFromScore } from './state.js';
import { getSupabase } from './supabase.js';
import * as storage from './storage.js';
import { syncStreak } from './progress.js';
import { preloadLeaderboards } from './leaderboard.js';

let saving = false;
let failed = false; // the automatic save didn't work: offer the button

/**
 * Whether today's finished quiz can still be saved for whoever is playing.
 * A score that waits to be saved belongs to the player who made it.
 */
function isUnsaved() {
  const day   = state.todayKey;
  const owner = storage.loadPendingSaves()[day];
  return storage.isFinished(day) && !storage.isSaved(day) && (!owner || owner === storage.getUserId());
}

/** What the results' second button does: 'save' the score, or 'view' the leaderboard. */
export function scoreAction() {
  if (state.edition.preview) return 'save'; // it says why it can't
  return isUnsaved() && (failed || !storage.getSavedUser()) ? 'save' : 'view';
}

/** Adds a score unless the day has one. Returns the one that was there, or null. */
async function insertScore(user, day, score) {
  const db = await getSupabase();
  const { data: existing, error: readError } = await db
    .from('scores').select('score').eq('user_id', user.id).eq('played_at', day).maybeSingle();
  if (readError) throw readError;
  if (existing) return existing.score;
  const { error } = await db.from('scores').insert({ user_id: user.id, score, played_at: day });
  if (error) throw error;
  return null;
}

/**
 * Saves today's score for `user`. Resolves to { isNew, score }; throws if it
 * can't, and then the next visit tries again.
 */
export async function saveScore(user) {
  // The day the answers belong to, even if midnight has passed since the page loaded
  const day   = state.todayKey;
  const score = countCorrect(state.answers);
  storage.addPendingSave(day, String(user.id));

  const existing = await insertScore(user, day, score);
  if (existing !== null && existing !== score && state.todayKey === day) {
    // They played on another device first: show that score, not this one
    state.answers = buildAnswersFromScore(existing, state.totalCats, state.qPerCat);
    storage.storeAnswers(day, state.answers);
    storage.markCrossDevice(day, String(user.id));
  }
  storage.markSaved(day);
  preloadLeaderboards({ fresh: true }); // with the new score, for "View Leaderboard"
  await syncStreak(user, day);
  return { isNew: existing === null, score: existing ?? score };
}

/**
 * Saves a finished quiz for the signed-in player. Resolves to what to tell
 * them, or null when there was nothing to do. After a failure it waits for
 * `retry`, or for the next visit.
 */
export async function autoSave({ retry = false } = {}) {
  const user = storage.getSavedUser();
  if (retry) failed = false;
  if (!user || saving || failed || state.edition.preview || !isUnsaved()) return null;
  saving = true;
  try {
    const { isNew } = await saveScore(user);
    return { ok: true, message: isNew ? `Saved as ${user.username}` : `${user.username} already has a score today` };
  } catch (e) {
    console.warn('Could not save the score:', e);
    failed = true;
    return { ok: false, message: "Couldn't save your score. Try again." };
  } finally {
    saving = false;
  }
}

/** Saves this player's earlier days that couldn't be saved at the time. Never throws. */
export async function savePastScores() {
  failed = false;
  const user = storage.getSavedUser();
  if (!user) return;
  for (const [day, owner] of Object.entries(storage.loadPendingSaves())) {
    if (day === state.todayKey || owner !== String(user.id)) continue;
    try {
      await insertScore(user, day, countCorrect(storage.loadAnswers(day) || []));
      storage.markSaved(day);
    } catch (e) {
      console.warn(`Could not save the score of ${day}:`, e);
    }
  }
}
