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

const DEFAULT_DIFFICULTIES = ['easy', 'medium'];

const CATEGORIES = [
  { name: 'General Knowledge', emoji: '🧠', sources: [9] },
  { name: 'History',           emoji: '📜', sources: [23] },
  { name: 'Science',           emoji: '🔬', sources: [17] },
  { name: 'Geography',         emoji: '🌍', sources: [22] },
  { name: 'Sports',            emoji: '⚽', sources: [21] },
  { name: 'Mythology',         emoji: '⚡', sources: [20] },
  { name: 'Art & Culture',     emoji: '🎨', sources: [25, 10, 13] },
  { name: 'Movies',            emoji: '🎬', sources: [11] },
  { name: 'Music',             emoji: '🎵', sources: [12] },
  { name: 'TV & Series',       emoji: '📺', sources: [14] },
  { name: 'Technology',        emoji: '💻', sources: [18, 30, 19] },
  { name: 'Animals',           emoji: '🦁', sources: [27] },
  { name: 'Video Games',       emoji: '🎮', sources: [15] },
  { name: 'Famous People',     emoji: '🌟', sources: [26, 24] },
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
