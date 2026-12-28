'use strict';

// Quizle categories and the source categories they draw from.
//
//   name, emoji   what players see (the name also picks the icon in js/icons.js)
//   sources       OpenTDB category ids (see bank/opentdb.json → "categories")
//   difficulties  which difficulties may be used, from every source; easy and
//                 medium are always preferred, "hard" is listed only where a
//                 category would otherwise run out
//
// Questions from The Trivia API are sorted into these categories by
// TTA_RULES below (its own categories and tags).
//
// `lastRun: true` lets a category run out: it is used while it has questions,
// and the inventory's check doesn't ask for more. Retire it once it's empty.
//
// To retire a category, add `retired: true`: the generator stops picking it
// and the inventory stops checking it, but old days keep showing it.
//
// Mapping chosen on 2026-12-22 from the first bank inventory: Mythology and
// Animals had no easy/medium questions left, so they are retired and their
// questions go to Art & Culture and Science; small OpenTDB categories are
// merged into related ones, and hard questions are allowed only where a
// category would otherwise run short. Run `node scripts/inventory.js --all`
// before changing it.

const DEFAULT_DIFFICULTIES = ['easy', 'medium'];

const CATEGORIES = [
  { name: 'General Knowledge', emoji: '🧠', sources: [9] },
  { name: 'History',           emoji: '📜', sources: [23] },
  { name: 'Science',           emoji: '🔬', sources: [17, 19, 27], difficulties: ['easy', 'medium', 'hard'] },
  { name: 'Geography',         emoji: '🌍', sources: [22] },
  { name: 'Sports',            emoji: '⚽', sources: [21, 28], difficulties: ['easy', 'medium', 'hard'] },
  { name: 'Mythology',         emoji: '⚡', sources: [20], retired: true },
  { name: 'Art & Culture',     emoji: '🎭', sources: [25, 10, 13, 20], difficulties: ['easy', 'medium', 'hard'] },
  { name: 'Movies',            emoji: '🎬', sources: [11] },
  { name: 'Music',             emoji: '🎵', sources: [12] },
  { name: 'TV & Series',       emoji: '📺', sources: [14, 32] },
  { name: 'Technology',        emoji: '💻', sources: [18, 30], difficulties: ['easy', 'medium', 'hard'] },
  { name: 'Animals',           emoji: '🦁', sources: [27], retired: true },
  { name: 'Video Games',       emoji: '🎮', sources: [15] },
  { name: 'Food & Drink',      emoji: '🍕', sources: [] },
  { name: 'Famous People',     emoji: '👑', sources: [26, 24], difficulties: ['easy', 'medium', 'hard'], lastRun: true },
].map(c => ({ difficulties: DEFAULT_DIFFICULTIES, retired: false, lastRun: false, ...c }));

const ACTIVE_CATEGORIES = CATEGORIES.filter(c => !c.retired);

// The Trivia API → Quizle category. The first rule that matches wins, so
// every question lands in one category at most. A rule matches on the
// question's TTA category (`from`), on any of its tags (`tags`), or on a tag
// prefix (`tagPrefix`); `to: null` leaves the question out.
// Mythology and Animals stay retired: their questions go to Art & Culture
// and Science, as the OpenTDB ones do.
const TTA_RULES = [
  { from: 'food_and_drink', to: 'Food & Drink' },
  { tags: ['topic:mythology', 'topic:greek-mythology', 'topic:norse-mythology', 'topic:egyptian-mythology'], to: 'Art & Culture' },
  { tagPrefix: 'animal:', to: 'Science' },
  { tags: ['science:technology', 'science:computing', 'science:the-internet'], to: 'Technology' },
  { tags: ['topic:video-games', 'org:video-game-companies'], to: 'Video Games' },
  { from: 'film_and_tv', tags: ['topic:film'], to: 'Movies' },
  { from: 'film_and_tv', to: 'TV & Series' },
  { from: 'general_knowledge', to: 'General Knowledge' },
  { from: 'history', to: 'History' },
  { from: 'science', to: 'Science' },
  { from: 'geography', to: 'Geography' },
  { from: 'sport_and_leisure', to: 'Sports' },
  { from: 'arts_and_literature', to: 'Art & Culture' },
  { from: 'society_and_culture', to: 'Art & Culture' },
  { from: 'music', to: 'Music' },
];

const ruleMatches = (rule, q) =>
  (!rule.from || rule.from === q.category) &&
  (!rule.tags || (q.tags || []).some(t => rule.tags.includes(t))) &&
  (!rule.tagPrefix || (q.tags || []).some(t => t.startsWith(rule.tagPrefix)));

/** The Quizle category name for a question from The Trivia API, or null. */
function ttaCategoryOf(q) {
  const rule = TTA_RULES.find(r => ruleMatches(r, q));
  return rule ? rule.to : null;
}

/**
 * The active Quizle category name a bank question belongs to, or null.
 * OpenTDB questions go to the active category that lists their id;
 * The Trivia API's go through TTA_RULES.
 */
function categoryOf(q) {
  if (q.source === 'tta') {
    const name = ttaCategoryOf(q);
    return name && ACTIVE_CATEGORIES.some(c => c.name === name) ? name : null;
  }
  const cat = ACTIVE_CATEGORIES.find(c => c.sources.includes(q.category));
  return cat ? cat.name : null;
}

const CATEGORIES_PER_DAY = 3;
const QUESTIONS_PER_CAT  = 3;

module.exports = {
  CATEGORIES,
  ACTIVE_CATEGORIES,
  TTA_RULES,
  ttaCategoryOf,
  categoryOf,
  CATEGORIES_PER_DAY,
  QUESTIONS_PER_CAT,
};
