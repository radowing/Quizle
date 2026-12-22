'use strict';

// Quizle categories and the OpenTDB categories they draw from.
//
//   name, emoji   what players see (the name also picks the icon in js/icons.js)
//   sources       OpenTDB category ids (see bank/opentdb.json → "categories")
//   difficulties  which OpenTDB difficulties may be used; easy and medium are
//                 always preferred, "hard" is listed only where a category
//                 would otherwise run out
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
  { name: 'Art & Culture',     emoji: '🎨', sources: [25, 10, 13, 20], difficulties: ['easy', 'medium', 'hard'] },
  { name: 'Movies',            emoji: '🎬', sources: [11] },
  { name: 'Music',             emoji: '🎵', sources: [12] },
  { name: 'TV & Series',       emoji: '📺', sources: [14, 32] },
  { name: 'Technology',        emoji: '💻', sources: [18, 30], difficulties: ['easy', 'medium', 'hard'] },
  { name: 'Animals',           emoji: '🦁', sources: [27], retired: true },
  { name: 'Video Games',       emoji: '🎮', sources: [15] },
  { name: 'Famous People',     emoji: '🌟', sources: [26, 24], difficulties: ['easy', 'medium', 'hard'] },
].map(c => ({ difficulties: DEFAULT_DIFFICULTIES, retired: false, ...c }));

const ACTIVE_CATEGORIES = CATEGORIES.filter(c => !c.retired);

const CATEGORIES_PER_DAY = 3;
const QUESTIONS_PER_CAT  = 3;

module.exports = {
  CATEGORIES,
  ACTIVE_CATEGORIES,
  CATEGORIES_PER_DAY,
  QUESTIONS_PER_CAT,
};
