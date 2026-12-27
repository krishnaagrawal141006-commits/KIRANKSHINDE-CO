#!/usr/bin/env node
/**
 * Fast, cross-platform JS syntax checker (replaces brittle shell one-liner).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const TARGETS = [
  'api',
  'admin',
  'employee',
  'portal',
  'tally-desktop-app',
  'tally-connector',
  'tally-bridge.js',
  'local-server.js',
  'app.js',
  'team-data.js',
];
const SKIP_DIRS = new Set(['node_modules', 'dist', '.next', '.venv', 'wa_session_profile']);

function collect(entry, out) {
  if (!fs.existsSync(entry)) return;
  const stat = fs.statSync(entry);
  if (stat.isFile()) {
    if (entry.endsWith('.js')) out.push(entry);
    return;
  }
  for (const child of fs.readdirSync(entry, { withFileTypes: true })) {
    if (SKIP_DIRS.has(child.name)) continue;
    collect(path.join(entry, child.name), out);
  }
}

const files = [];
for (const t of TARGETS) collect(t, files);
files.sort();

for (const file of files) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
console.log(`SYNTAX CHECK PASSED — ${files.length} JS files verified.`);
