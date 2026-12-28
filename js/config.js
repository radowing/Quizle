// App-wide constants.

export const QUESTIONS_DIR     = 'questions';     // per-day JSON files: questions/YYYY-MM-DD.json
export const AUTO_ADVANCE_MS   = 1500;            // delay before auto-advancing after an answer
export const TOAST_DURATION_MS = 2500;            // how long a toast notification stays visible
export const ACTIVE_USER_DAYS  = 30;              // look-back window for "active users" in the Save flow

// Public half of the key that signs push notifications (scripts/generate-vapid-keys.js)
export const VAPID_PUBLIC_KEY  = 'BP8K0W-DowG7WkRSGdAmUUxpq242BhLKOerv8w5wikiZXKVd9V7CuVYW63x8IMPLtyi0fOvHES-B93L5cN4U8wI';

// ── Supabase ──────────────────────────────────────────────
export const SUPABASE_URL      = 'https://hdoikttjsbdtnbsinyxb.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhkb2lrdHRqc2JkdG5ic2lueXhiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0NDM0ODAsImV4cCI6MjA5MDAxOTQ4MH0.gyaxk7C9KwhB1VO2dXvp83d7w0ai2vs5q0dde6HD160';

// supabase-js is pinned and checked with Subresource Integrity. To upgrade, change
// the version and the hash together:
//   openssl dgst -sha384 -binary dist/umd/supabase.js | openssl base64 -A
export const SUPABASE_JS_URL          = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js';
export const SUPABASE_JS_SRI          = 'sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p';
export const SUPABASE_LOAD_TIMEOUT_MS = 8000;
export const SUPABASE_UNAVAILABLE_MSG = 'Leaderboard is unavailable right now. Try again later.';
