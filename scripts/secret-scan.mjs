#!/usr/bin/env node
/**
 * Zero-dependency secret scanner for KIRANKSHINDE-CO.
 * Usage: node scripts/secret-scan.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SKIP_DIRS = new Set(['.git', 'node_modules', '.next', 'dist', 'locations', 'tmp', 'outputs', '__pycache__', '.venv', 'wa_session_profile']);
const SKIP_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.ico', '.gif', '.zip', '.docx', '.xlsx', '.pdf', '.woff', '.woff2', '.ttf']);
const SKIP_FILES = new Set(['package-lock.json', 'sitemap.xml']);

const RULES = [
  { name: 'Hardcoded legacy bridge token', regex: /ks_tally_secret_2026/ },
  { name: 'AWS Access Key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Google API Key', regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: 'Groq API Key', regex: /\bgsk_[0-9A-Za-z]{20,}\b/ },
  { name: 'OpenAI/NaraRouter Secret Key', regex: /\bsk-[0-9A-Za-z_-]{20,}\b/ },
  { name: 'GitHub PAT', regex: /\bghp_[0-9A-Za-z]{36}\b/ },
  { name: 'Slack Token', regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/ },
  { name: 'Supabase Secret Key', regex: /\bsb_secret_[A-Za-z0-9_-]{16,}\b/ },
  { name: 'Private Key Block', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'Hardcoded JWT', regex: /\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\b/ },
];

const findings = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (SKIP_FILES.has(entry.name)) continue;
    if (SKIP_EXTS.has(path.extname(entry.name).toLowerCase())) continue;
    const rel = path.relative(ROOT, full);
    if (rel === 'scripts/secret-scan.mjs') continue;
    let content;
    try {
      content = fs.readFileSync(full, 'utf8');
    } catch {
      continue;
    }
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      for (const rule of RULES) {
        if (rule.regex.test(line)) {
          findings.push(`${rel}:${i + 1} [${rule.name}]`);
        }
      }
    }
  }
}

walk(ROOT);

if (findings.length > 0) {
  console.error('SECRET SCAN FAILED — potential secrets found:');
  for (const f of findings) console.error('  -', f);
  process.exit(1);
}

console.log('SECRET SCAN PASSED — 0 leaked secrets found.');
