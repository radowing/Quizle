#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// scripts/backup-database.js  –  saves players, streaks and scores
//
// Usage:
//   node scripts/backup-database.js [FILE]   # default: quizle-backup-YYYY-MM-DD.json
//
// Reads with the app's publishable key, so it needs no secret and can't read
// PINs. Exits with 1, and writes nothing, if anything is missing. Runs every
// week in .github/workflows/backup-database.yml.
// ─────────────────────────────────────────────────────────────────

'use strict';

const fs = require('fs');
const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = require('../js/config.js');
const { getTodayInAppTimezone } = require('./lib/questions-store');
const { readBackup, formatBackup } = require('./lib/backup');

async function main() {
  const file   = process.argv[2] || `quizle-backup-${getTodayInAppTimezone()}.json`;
  const backup = await readBackup({ url: SUPABASE_URL, key: SUPABASE_PUBLISHABLE_KEY });
  fs.writeFileSync(file, formatBackup(backup), 'utf-8');
  console.log(`💾  ${file}: ${backup.users.length} players, ${backup.scores.length} scores`);
}

main().catch(err => {
  console.error(`❌  No backup: ${err.message}`);
  process.exit(1);
});
