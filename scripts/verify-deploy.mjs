#!/usr/bin/env node
/**
 * Post-deploy smoke & health verifier for Vercel deployments.
 * Usage: SITE_URL=https://cakiran.co.in node scripts/verify-deploy.mjs
 * Exits non-zero if any critical check fails (use in CI to trigger rollback).
 */
const base = String(process.env.SITE_URL || '').replace(/\/+$/, '');
if (!base) {
  console.error('Usage: SITE_URL=https://your-domain node scripts/verify-deploy.mjs');
  process.exit(1);
}

async function check(name, path, opts = {}, validate) {
  const res = await fetch(`${base}${path}`, {
    ...opts,
    signal: AbortSignal.timeout(10000),
  });
  await validate(res);
  console.log(`PASS: ${name} (HTTP ${res.status})`);
}

async function main() {
  // 1. Public pages & security headers
  await check('Homepage + security headers', '/', {}, async (res) => {
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    if (res.headers.get('x-content-type-options') !== 'nosniff') {
      throw new Error('Missing X-Content-Type-Options: nosniff header');
    }
    const enc = res.headers.get('content-encoding') || '';
    if (enc && !/br|gzip/i.test(enc)) throw new Error(`Unexpected encoding: ${enc}`);
  });

  await check('Payment portal (/pay)', '/pay', {}, async (res) => {
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  });

  // 2. Public config returns ETag and supports 304 Not Modified
  let etag = '';
  await check('Public config + ETag', '/api/public-config', {}, async (res) => {
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    etag = res.headers.get('etag') || '';
    if (!etag) throw new Error('Missing ETag header');
    const data = await res.json();
    if ('serviceRoleKey' in data) throw new Error('CRITICAL: serviceRoleKey leaked!');
  });
  await check('Public config conditional 304', '/api/public-config', { headers: { 'If-None-Match': etag } }, async (res) => {
    if (res.status !== 304) throw new Error(`Expected 304, got ${res.status}`);
  });

  // 3. Protected APIs fail closed unauthenticated
  await check('Tally queue rejects unauthenticated', '/api/tally/queue', { headers: { Origin: base } }, async (res) => {
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });
  await check('PMS bootstrap rejects unauthenticated', '/api/pms?action=bootstrap', {}, async (res) => {
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  console.log('\nALL DEPLOY HEALTH CHECKS PASSED!');
}

main().catch((err) => {
  console.error(`DEPLOY CHECK FAILED: ${err.message}`);
  process.exit(1);
});
