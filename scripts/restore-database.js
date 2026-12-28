#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// scripts/restore-database.js  –  turns a backup into SQL that puts it back
//
// Usage:
//   node scripts/restore-database.js quizle-backup-2026-12-28.json 4821 > restore.sql
//
// Then run restore.sql in the Supabase SQL editor. It adds the players and
// scores that are missing and changes nothing that is there. PINs are not in
// the backup: 4821 above becomes the PIN of every player it brings back.
// ─────────────────────────────────────────────────────────────────

'use strict';

const fs = require('fs');
const { restoreSql } = require('./lib/backup');

const [file, pin] = process.argv.slice(2);
try {
  if (!file || !pin) throw new Error('usage: node scripts/restore-database.js BACKUP.json PIN > restore.sql');
  process.stdout.write(restoreSql(JSON.parse(fs.readFileSync(file, 'utf-8')), pin));
} catch (err) {
  console.error(`❌  ${err.message}`);
  process.exitCode = 1;
}
