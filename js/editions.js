// Special editions and skins, as data.
//
// An edition is active on the days from `from` to `to` (inclusive), or on any
// day when the URL has `?<previewParam>=1`. Several can be active at once:
// their settings are applied in this order over DEFAULT_SETTINGS.
//
// To add one: add an entry here, matching CSS scoped to its `bodyClass` in
// css/style.css, and any elements it shows in index.html.

export const DEFAULT_SETTINGS = {
  shareTitle:  '🧩 Quizle',             // first line of the share text, before the date
  compact:     false,                    // one question per category; compact share grid
  scrollTabs:  false,                    // scroll the active category tab into view
  hit:         '🟩',                     // result dots and share text
  miss:        '🟥',
  dotMarks:    true,                     // draw ✓/✗ over the result dots (for hit/miss that differ only by colour)
  hatTricks:   false,                    // add a "Hat-tricks" line for perfect categories
  trophies:    ['◆', '◈', '◇', '○'],     // results icon for 100%, ≥70%, ≥40%, less
  introSubLabel: null,                   // totalCats → intro sub-label text
  leaderboardIcon: null,                 // text for the header leaderboard button
  favicon:     null,                     // replaces the favicon, touch icon and manifest icons
};

export const EDITIONS = [
  {
    // 100-day celebration: all 14 categories, 1 question each.
    id: '100day',
    from: '2026-07-04',
    to: '2026-07-04',
    previewParam: 'edition100day',
    questionsDate: '2026-07-04',   // file to load; progress is stored under this date
    noSaveInPreview: true,         // a preview on another day saves no score or streak
    bodyClass: 'edition-100day',
    showIds: ['edition100dayBadge', 'edition100dayBanner'],
    resultsBannerId: 'edition100dayResultsBanner',
    settings: {
      shareTitle: '🎉 Quizle · 100 Day Edition',
      compact: true,
      scrollTabs: true,
      introSubLabel: totalCats => `${totalCats} categories · 1 question each · 1 special day`,
    },
  },
  {
    // World Cup skin: visual only, no gameplay changes.
    id: 'worldcup',
    from: '2026-07-13',
    to: '2026-07-20',              // one day after the final
    previewParam: 'worldcup',
    bodyClass: 'world-cup',
    settings: {
      hit: '⚽',
      miss: '🧤',
      dotMarks: false,             // ball and glove already differ in shape
      hatTricks: true,
      trophies: ['🏆', '⚽', '🌍', '🥅'],
      leaderboardIcon: '⚽',
      favicon: 'assets/favicon-worldcup.png',
    },
  },
];

const isForced = (edition, search) => search.includes(`${edition.previewParam}=1`);
const isOnDate = (edition, todayKey) => todayKey >= edition.from && todayKey <= edition.to;

/**
 * Works out which editions are active for `todayKey` and URL query `search`.
 * Returns { active, settings, questionsDate, preview, isActive(id) }:
 *   settings       DEFAULT_SETTINGS overridden by every active edition
 *   questionsDate  the date whose file to load instead of today's, or null
 *   preview        true when a no-save edition is forced on another day
 */
export function resolveEditions(todayKey, search = '', editions = EDITIONS) {
  const active = editions.filter(e => isForced(e, search) || isOnDate(e, todayKey));
  const settings = Object.assign({}, DEFAULT_SETTINGS, ...active.map(e => e.settings));
  const questionsDate = active.find(e => e.questionsDate)?.questionsDate ?? null;
  const preview = active.some(e => e.noSaveInPreview && isForced(e, search) && !isOnDate(e, todayKey));
  const ids = new Set(active.map(e => e.id));
  return { active, settings, questionsDate, preview, isActive: id => ids.has(id) };
}

/** Picks the results icon for a share of correct answers. */
export function trophyFor(pct, trophies) {
  return pct === 1 ? trophies[0] : pct >= 0.7 ? trophies[1] : pct >= 0.4 ? trophies[2] : trophies[3];
}
