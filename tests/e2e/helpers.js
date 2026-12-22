// @ts-check
// Shared fixtures for the Playwright tests: a fixed day, its questions, and
// a page set-up with a frozen clock, no network beyond the local server, a
// captured share text and, optionally, a mocked Supabase.

const fs   = require('fs');
const path = require('path');

const TODAY = '2026-03-10';                     // a Tuesday
const NOW   = new Date('2026-03-10T10:00:00Z'); // 12:00 in Europe/Athens
const EDITION_100DAY_DATE = '2026-07-04';

// 3 categories × 3 questions. The correct option is at index (qi + ci) % 4.
const DAY = {
  date: TODAY,
  categories: [
    { name: 'Geography', emoji: '🌍' },
    { name: 'Music', emoji: '🎵' },
    { name: 'Science', emoji: '🔬' },
  ].map((cat, ci) => ({
    ...cat,
    questions: [0, 1, 2].map(qi => ({
      q: `${cat.name} question ${qi + 1} <b>?</b>`,
      options: ['Alpha', 'Bravo', 'Charlie', 'Delta'].map(o => `${o} ${ci}${qi}`),
      answer: (qi + ci) % 4,
    })),
  })),
};

// 14 categories × 1 question, like the 100-day edition file.
const EDITION_DAY = {
  date: EDITION_100DAY_DATE,
  categories: Array.from({ length: 14 }, (_, ci) => ({
    name: `Category ${ci + 1}`,
    emoji: ['🧠', '📜', '🔬', '🌍', '⚽', '⚡', '🎨', '🎬', '🎵', '📺', '💻', '🦁', '🎮', '🌟'][ci],
    questions: [{ q: `Edition question ${ci + 1}`, options: ['A', 'B', 'C', 'D'], answer: 0 }],
  })),
};

// Which questions the full-day test answers correctly (6 of 9).
const PATTERN = [[true, false, true], [true, true, true], [false, false, true]];

const pageErrors = [];

/** Fixed clock, no network beyond the local server, captured share text. */
async function setUp(page, { questions = { [TODAY]: DAY, [EDITION_100DAY_DATE]: EDITION_DAY }, storage = {}, supabase = null } = {}) {
  page.on('pageerror', err => pageErrors.push(err.message));
  await page.clock.setFixedTime(NOW);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.hostname === 'localhost' ? route.fallback() : route.abort();
  });
  if (supabase) await mockSupabase(page, supabase);
  await page.route('**/questions/*.json*', route => {
    const date = new URL(route.request().url()).pathname.match(/(\d{4}-\d{2}-\d{2})\.json$/)?.[1];
    const data = date && questions[date];
    return data ? route.fulfill({ json: data }) : route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.addInitScript(seed => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
    }
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.__shared = text; } },
      configurable: true,
    });
  }, storage);
}

const SUPABASE_JS = fs.readFileSync(path.join(__dirname, '..', '..', 'node_modules', '@supabase', 'supabase-js', 'dist', 'umd', 'supabase.js'));
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
};

/**
 * Serves the real supabase-js (the same file as on jsDelivr, so the SRI hash
 * matches) and answers the REST API from `handlers`:
 *   rpc:   { name: args => result }             database functions
 *   rest:  { 'METHOD table': req => rows }      table requests; rows is an
 *                                               array (single() gets its first row)
 *   calls                                       array that receives every
 *                                               { rpc, args } or { rest, url, body }
 */
async function mockSupabase(page, { rpc = {}, rest = {}, calls = [] }) {
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/**', route =>
    route.fulfill({ body: SUPABASE_JS, contentType: 'application/javascript', headers: CORS }));
  await page.route('https://*.supabase.co/rest/v1/**', async route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const url  = new URL(req.url());
    const name = url.pathname.match(/\/rest\/v1\/rpc\/(\w+)$/)?.[1];
    if (name && rpc[name]) {
      const args = req.postDataJSON() || {};
      calls.push({ rpc: name, args });
      return route.fulfill({ json: await rpc[name](args), headers: CORS });
    }
    const key = `${req.method()} ${url.pathname.match(/\/rest\/v1\/(\w+)$/)?.[1]}`;
    if (rest[key]) {
      const body = req.postData() ? req.postDataJSON() : null;
      calls.push({ rest: key, url: decodeURIComponent(url.search), body });
      const rows = await rest[key]({ url, body });
      if (!(req.headers().accept || '').includes('vnd.pgrst.object')) return route.fulfill({ json: rows, headers: CORS });
      return rows.length === 1
        ? route.fulfill({ json: rows[0], headers: CORS })
        : route.fulfill({ status: 406, json: { code: 'PGRST116', message: 'not one row' }, headers: CORS });
    }
    return route.fulfill({ status: 404, json: { message: `no mock for ${req.method()} ${req.url()}` }, headers: CORS });
  });
}

module.exports = { TODAY, NOW, EDITION_100DAY_DATE, DAY, EDITION_DAY, PATTERN, pageErrors, setUp };
