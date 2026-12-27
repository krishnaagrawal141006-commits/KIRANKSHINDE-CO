import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

function makeRes() {
  const headers = {};
  const res = {
    statusCode: 200,
    headers,
    body: null,
    ended: false,
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
    send(data) { this.body = data; return this; },
    end() { this.ended = true; return this; },
  };
  return res;
}

function resetEnv() {
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key-do-not-use';
  process.env.SUPABASE_ANON_KEY = 'test-anon-key';
  process.env.SUPABASE_ADMIN_EMAILS = 'admin@cakiran.co.in';
  process.env.TALLY_BRIDGE_TOKEN = 'test-strong-bridge-token-999';
  process.env.APP_SIGNING_SECRET_CURRENT = 'signing-secret-v2';
  process.env.APP_SIGNING_SECRET_PREVIOUS = 'signing-secret-v1';
  delete process.env.TURNSTILE_SECRET_KEY;
  delete process.env.NARAROUTER_API_KEY;
  globalThis.__ksRateBuckets = new Map();
}

test('public-config contract: returns safe keys, ETag, and 304 Not Modified', () => {
  resetEnv();
  const handler = require('../api/public-config.js');
  const res1 = makeRes();
  handler({ method: 'GET', headers: {} }, res1);
  assert.equal(res1.statusCode, 200);
  assert.ok(res1.headers.etag?.startsWith('W/"'));
  const parsed = JSON.parse(res1.body);
  assert.equal('serviceRoleKey' in parsed, false);
  assert.equal('url' in parsed, true);
  assert.equal('turnstileSiteKey' in parsed, true);

  const res2 = makeRes();
  handler({ method: 'GET', headers: { 'if-none-match': res1.headers.etag } }, res2);
  assert.equal(res2.statusCode, 304);
  assert.equal(res2.ended, true);

  const resBad = makeRes();
  handler({ method: 'POST', headers: {} }, resBad);
  assert.equal(resBad.statusCode, 405);
});

test('upload-document security scan: blocks disguised PE/ELF/HTML/SVG/double-ext malware', async () => {
  resetEnv();
  global.fetch = async (url) => {
    if (String(url).includes('/auth/v1/user')) {
      return { ok: true, status: 200, json: async () => ({ id: 'a1', email: 'admin@cakiran.co.in' }) };
    }
    return { ok: true, status: 200, json: async () => ({ signedURL: '/object/sign/client-documents/x' }) };
  };
  const handler = require('../api/admin/upload-document.js');

  const cases = [
    { fileName: 'invoice.pdf.exe', dataBase64: Buffer.from('%PDF-1.4').toString('base64') },
    { fileName: 'fake.pdf', dataBase64: Buffer.from([0x4d, 0x5a, 0x90, 0x00]).toString('base64') }, // PE/MZ
    { fileName: 'elf.pdf', dataBase64: Buffer.from([0x7f, 0x45, 0x4c, 0x46]).toString('base64') },  // ELF
    { fileName: 'xss.png', dataBase64: Buffer.from('<svg onload=alert(1)></svg>').toString('base64') },
    { fileName: 'bad.pdf', dataBase64: Buffer.from('not really a pdf').toString('base64') },
  ];
  for (const c of cases) {
    const res = makeRes();
    await handler({ method: 'POST', headers: { authorization: 'Bearer adm' }, body: { clientId: 'c1', ...c } }, res);
    assert.equal(res.statusCode, 400, `Expected 400 for ${c.fileName}`);
  }

  // Valid PDF passes signature scan
  const okRes = makeRes();
  await handler({
    method: 'POST',
    headers: { authorization: 'Bearer adm' },
    body: { clientId: 'c1', fileName: 'valid-itr.pdf', dataBase64: Buffer.from('%PDF-1.7\n1 0 obj').toString('base64') }
  }, okRes);
  assert.equal(okRes.statusCode, 201);
  assert.equal(okRes.body.scanned, 'signature-verified');
});

test('api/tally contract: blocks Origin/Referer spoofing & old token, allows valid bridge token', async () => {
  resetEnv();
  global.fetch = async () => ({ ok: true, status: 200, json: async () => ([]) });
  const handler = require('../api/tally.js');

  const spoof = makeRes();
  await handler({ method: 'GET', url: '/api/tally?action=queue', query: { action: 'queue' }, headers: { origin: 'https://cakiran.co.in', referer: 'https://cakiran.co.in/admin/' } }, spoof);
  assert.equal(spoof.statusCode, 401);

  const hbAnon = makeRes();
  await handler({ method: 'GET', url: '/api/tally?action=heartbeat', query: { action: 'heartbeat' }, headers: {} }, hbAnon);
  assert.equal(hbAnon.statusCode, 401);

  const legacyToken = ['ks', 'tally', 'secret', '2026'].join('_');
  const legacy = makeRes();
  await handler({ method: 'POST', url: '/api/tally?action=heartbeat', query: { action: 'heartbeat' }, headers: { 'x-bridge-token': legacyToken }, body: {} }, legacy);
  assert.equal(legacy.statusCode, 401);

  const valid = makeRes();
  await handler({ method: 'GET', url: '/api/tally?action=queue', query: { action: 'queue' }, headers: { 'x-bridge-token': process.env.TALLY_BRIDGE_TOKEN } }, valid);
  assert.equal(valid.statusCode, 200);
  assert.ok(Array.isArray(valid.body.queue));
});

test('api/admin/* fail-closed when SUPABASE_ADMIN_EMAILS is unset', async () => {
  resetEnv();
  delete process.env.SUPABASE_ADMIN_EMAILS;
  global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ id: 'u1', email: 'staff@cakiran.co.in' }) });

  for (const mod of ['assign-task.js', 'create-employee.js', 'deadlines.js', 'invoice.js', 'list-tasks.js', 'update-task.js', 'upload-document.js']) {
    const handler = require(`../api/admin/${mod}`);
    const res = makeRes();
    await handler({ method: mod === 'list-tasks.js' || mod === 'invoice.js' ? 'GET' : 'POST', headers: { authorization: 'Bearer staff' }, body: {} }, res);
    assert.equal(res.statusCode, 403, `${mod} must fail closed with 403`);
  }
});

test('api/employee/update-task ownership & completion guard', async () => {
  resetEnv();
  global.fetch = async (url, opts = {}) => {
    if (String(url).includes('/auth/v1/user')) {
      return { ok: true, status: 200, json: async () => ({ id: 'e1', email: 'emp@cakiran.co.in', user_metadata: { name: 'Emp' } }) };
    }
    if (opts.method === 'PATCH') {
      return { ok: true, status: 200, json: async () => ([{ id: 't-own', stage: 'in-review' }]) };
    }
    if (String(url).includes('id=eq.t-other')) {
      return { ok: true, status: 200, json: async () => ([{ id: 't-other', assigned_employee_email: 'other@cakiran.co.in', remarks: [] }]) };
    }
    return { ok: true, status: 200, json: async () => ([{ id: 't-own', assigned_employee_email: 'emp@cakiran.co.in', remarks: [] }]) };
  };
  const handler = require('../api/employee/update-task.js');

  const cross = makeRes();
  await handler({ method: 'PATCH', headers: { authorization: 'Bearer e' }, body: { taskId: 't-other', stage: 'in-progress' } }, cross);
  assert.equal(cross.statusCode, 403);

  const complete = makeRes();
  await handler({ method: 'PATCH', headers: { authorization: 'Bearer e' }, body: { taskId: 't-own', stage: 'completed' } }, complete);
  assert.equal(complete.statusCode, 403);

  const ok = makeRes();
  await handler({ method: 'PATCH', headers: { authorization: 'Bearer e' }, body: { taskId: 't-own', stage: 'in-review' } }, ok);
  assert.equal(ok.statusCode, 200);
});

test('api/pms bot protection, double-ext upload block, bootstrap ETag/304, batching & key-ring rotation', async () => {
  resetEnv();
  const batchSizes = [];
  global.fetch = async (url, opts = {}) => {
    const u = String(url);
    if (u.includes('/auth/v1/user')) {
      return { ok: true, status: 200, json: async () => ({ id: 'a1', email: 'admin@cakiran.co.in', user_metadata: { role: 'admin', name: 'CA Admin' } }) };
    }
    if (u.includes('/rest/v1/clients') && opts.method === 'POST') {
      const parsed = JSON.parse(opts.body);
      batchSizes.push(Array.isArray(parsed) ? parsed.length : 1);
      return { ok: true, status: 201, json: async () => null };
    }
    if (u.includes('/rest/v1/employees')) {
      return { ok: true, status: 200, json: async () => ([{ id: 'emp1', name: 'Admin', role: 'admin', is_active: true, managed_password: 'should-be-stripped' }]) };
    }
    return { ok: true, status: 200, json: async () => ([]) };
  };

  const pms = require('../api/pms.js');

  // 1. Honeypot blocks bot submissions
  const botRes = makeRes();
  await pms({ method: 'POST', query: { action: 'portal-upload' }, headers: {}, body: { clientName: 'Spam', phone: '9876543210', website: 'http://evil.bot' } }, botRes);
  assert.equal(botRes.statusCode, 400);

  // 2. Double extension blocked on OneDrive upload session
  const dblRes = makeRes();
  await pms({ method: 'POST', query: { action: 'onedrive-upload-session' }, headers: {}, body: { clientName: 'Valid Client', phone: '9876543210', fileName: 'bill.pdf.exe' } }, dblRes);
  assert.equal(dblRes.statusCode, 400);

  // 3. OTP rate limit kicks in after 4 attempts per phone
  for (let i = 0; i < 4; i++) {
    const r = makeRes();
    await pms({ method: 'POST', query: { action: 'client-doc-request-otp' }, headers: { 'x-forwarded-for': '203.0.113.10' }, body: { phone: '9876543210' } }, r);
    assert.notEqual(r.statusCode, 429);
  }
  const rlRes = makeRes();
  await pms({ method: 'POST', query: { action: 'client-doc-request-otp' }, headers: { 'x-forwarded-for': '203.0.113.10' }, body: { phone: '9876543210' } }, rlRes);
  assert.equal(rlRes.statusCode, 429);

  // 4. Bootstrap ETag + 304 + strips managed_password
  const b1 = makeRes();
  await pms({ method: 'GET', query: { action: 'bootstrap' }, headers: { authorization: 'Bearer adm' } }, b1);
  assert.equal(b1.statusCode, 200);
  assert.ok(b1.headers.etag?.startsWith('W/"'));
  assert.equal(b1.body.includes('should-be-stripped'), false);

  const b2 = makeRes();
  await pms({ method: 'GET', query: { action: 'bootstrap' }, headers: { authorization: 'Bearer adm', 'if-none-match': b1.headers.etag } }, b2);
  assert.equal(b2.statusCode, 304);

  // 5. Bulk import batches writes (65 rows -> 2 chunks: 50 + 15)
  const rows = Array.from({ length: 65 }, (_, i) => ({ clientName: `Client ${i}` }));
  const imp = makeRes();
  await pms({ method: 'POST', query: { action: 'bulk-import-excel' }, headers: { authorization: 'Bearer adm' }, body: { rows } }, imp);
  assert.equal(imp.statusCode, 200);
  assert.equal(imp.body.batched, true);
  assert.deepEqual(batchSizes, [50, 15]);

  // 6. Key-ring rotation verifies token signed with PREVIOUS secret
  const exp = Date.now() + 60_000;
  const payload = `c1|9876543210|${exp}`;
  const prevSig = crypto.createHmac('sha256', process.env.APP_SIGNING_SECRET_PREVIOUS).update(payload).digest('hex');
  const prevToken = Buffer.from(`${payload}|${prevSig}`).toString('base64url');
  const docList = makeRes();
  await pms({ method: 'POST', query: { action: 'client-doc-list' }, headers: {}, body: { token: prevToken } }, docList);
  // Expect 200 once clientClientPortalToken uses verifyHmacWithRing
  assert.equal(docList.statusCode, 200);
});

test('chaos scenarios: Supabase 500/network drop & malformed JSON fail gracefully without leaking secrets', async () => {
  resetEnv();
  const pms = require('../api/pms.js');

  global.fetch = async () => { throw new Error('ECONNRESET: upstream Supabase unreachable'); };
  const netFail = makeRes();
  await pms({ method: 'POST', query: { action: 'portal-upload' }, headers: {}, body: { clientName: 'Client A', phone: '9876543210' } }, netFail);
  assert.ok([500, 502, 503, 200].includes(netFail.statusCode));
  assert.equal(JSON.stringify(netFail.body || '').includes('test-service-role-key'), false);

  const tally = require('../api/tally.js');
  const badJson = makeRes();
  await tally({
    method: 'POST',
    url: '/api/tally?action=heartbeat',
    query: { action: 'heartbeat' },
    headers: { 'x-bridge-token': process.env.TALLY_BRIDGE_TOKEN },
    body: '{broken-json',
  }, badJson);
  assert.equal(badJson.statusCode, 400);
  // Verify no crash leaks secrets
  assert.equal(JSON.stringify(badJson.body || '').includes('test-service-role-key'), false);

  // Chaos: missing AI key fails cleanly with descriptive message
  const NaraRouterAI = require('../tally-desktop-app/ai-router.js');
  const ai = new NaraRouterAI();
  await assert.rejects(() => ai.request('/chat/completions', {}), /NARAROUTER_API_KEY/);
});

test('Phase 2/4/5: trace headers, pagination, ETag/304, idempotency, review-drafts Origin/rate-limit, circuit breaker', async () => {
  resetEnv();
  const obs = require('../api/_observability.js');
  obs._resetCircuitBreakers();
  obs._resetLatencyStats();

  // 1. list-tasks: pagination + ETag/304 + trace headers
  const sampleTasks = Array.from({ length: 12 }, (_, i) => ({
    id: `t-${i}`,
    client_id: `c-${i}`,
    task_name: `Task ${i}`,
    assigned_employee_email: 'emp@cakiran.co.in',
    stage: 'todo',
  }));
  global.fetch = async (url) => {
    const u = String(url);
    if (u.includes('/auth/v1/user')) return { ok: true, status: 200, json: async () => ({ id: 'a1', email: 'admin@cakiran.co.in' }) };
    if (u.includes('/rest/v1/compliance_tasks')) return { ok: true, status: 200, json: async () => sampleTasks };
    if (u.includes('/rest/v1/clients')) return { ok: true, status: 200, json: async () => ([{ id: 'c-0', name: 'Alpha Corp' }]) };
    if (u.includes('/rest/v1/invoices')) return { ok: true, status: 200, json: async () => ([{ id: 'IDEMP-inv1', status: 'Pending' }]) };
    if (u.includes('/rest/v1/tally_sync_queue')) return { ok: true, status: 200, json: async () => ([{ id: 'q1', source_id: 'idem-tally-1', status: 'PENDING' }]) };
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'Great service.\nPrompt replies.\nVery helpful team.' } }] }) };
  };

  const listTasks = require('../api/admin/list-tasks.js');
  const lt1 = makeRes();
  await listTasks({ method: 'GET', query: { page: '2', limit: '5' }, headers: { authorization: 'Bearer adm', 'x-trace-id': 'trace-abc-123' } }, lt1);
  assert.equal(lt1.statusCode, 200);
  assert.equal(lt1.headers['x-trace-id'], 'trace-abc-123');
  assert.ok(lt1.headers['x-request-id']);
  assert.ok(lt1.headers.etag?.startsWith('W/"'));
  const ltData = JSON.parse(lt1.body);
  assert.equal(ltData.tasks.length, 5);
  assert.equal(ltData.pagination.page, 2);
  assert.equal(ltData.pagination.total, 12);
  assert.equal(ltData.pagination.hasMore, true);

  const lt304 = makeRes();
  await listTasks({ method: 'GET', query: { page: '2', limit: '5' }, headers: { authorization: 'Bearer adm', 'if-none-match': lt1.headers.etag } }, lt304);
  assert.equal(lt304.statusCode, 304);

  // 2. invoice POST idempotency replay
  const invHandler = require('../api/admin/invoice.js');
  const invRes = makeRes();
  await invHandler({
    method: 'POST',
    headers: { authorization: 'Bearer adm', 'idempotency-key': 'inv1' },
    body: { clientName: 'Alpha', amount: 5000 }
  }, invRes);
  assert.equal(invRes.statusCode, 200);
  assert.equal(invRes.body.idempotentReplay, true);

  // 3. tally queue POST idempotency replay
  const tallyHandler = require('../api/tally.js');
  const tRes = makeRes();
  await tallyHandler({
    method: 'POST',
    url: '/api/tally?action=queue',
    query: { action: 'queue' },
    headers: { 'x-bridge-token': process.env.TALLY_BRIDGE_TOKEN, 'idempotency-key': 'idem-tally-1' },
    body: { clientName: 'Alpha', amount: 5000 }
  }, tRes);
  assert.equal(tRes.statusCode, 200);
  assert.equal(tRes.body.idempotentReplay, true);

  // 4. review-drafts Origin block (no admin auth required on valid origin)
  process.env.GROQ_API_KEY = 'test-groq-key-placeholder';
  globalThis.__ksReviewRate = new Map();
  const reviewHandler = require('../api/admin/review-drafts.js');
  const badOrigin = makeRes();
  await reviewHandler({ method: 'POST', headers: { origin: 'https://evil-site.example' }, body: { feedback: 'Fast' } }, badOrigin);
  assert.equal(badOrigin.statusCode, 403);

  const okOrigin = makeRes();
  await reviewHandler({ method: 'POST', headers: { origin: 'https://cakiran.co.in' }, body: { feedback: 'Quick filing' } }, okOrigin);
  assert.equal(okOrigin.statusCode, 200);
  assert.equal(okOrigin.body.drafts.length, 3);

  // 5. Circuit breaker opens after consecutive failures
  for (let i = 0; i < 5; i++) {
    await assert.rejects(() => obs.callWithResilience('svc-test', async () => { throw new Error('500 fail'); }, { retries: 0, failureThreshold: 5, resetMs: 30000 }));
  }
  await assert.rejects(() => obs.callWithResilience('svc-test', async () => 'ok', { retries: 0, failureThreshold: 5, resetMs: 30000 }), /Circuit breaker open/);
});

test('Phase 1 Wave 2: 8 admin-only RBAC locks, scoped notification-read, OTP failed_attempts lockout & HttpOnly cookie', async () => {
  resetEnv();
  const patchedOtpPayloads = [];
  const sampleOtpHash = (() => {
    const salt = '0123456789abcdef';
    const digest = crypto.createHash('sha256').update(`${salt}:654321`).digest('hex');
    return `${salt}:${digest}`;
  })();

  global.fetch = async (url, opts = {}) => {
    const u = String(url);
    if (u.includes('/auth/v1/user')) {
      return { ok: true, status: 200, json: async () => ({ id: 'user-emp-1', email: 'emp@cakiran.co.in', user_metadata: { role: 'employee' } }) };
    }
    if (u.includes('/rest/v1/employees')) {
      return { ok: true, status: 200, json: async () => ([{ id: 'emp-1', name: 'Staff', role: 'employee', is_active: true }]) };
    }
    if (u.includes('/rest/v1/admin_notifications') && (!opts.method || opts.method === 'GET')) {
      if (u.includes('11111111-1111-1111-1111-111111111111')) {
        return { ok: true, status: 200, json: async () => ([{ id: '11111111-1111-1111-1111-111111111111', recipient_employee_id: 'emp-1', recipient_user_id: null }]) };
      }
      return { ok: true, status: 200, json: async () => ([{ id: '22222222-2222-2222-2222-222222222222', recipient_employee_id: 'emp-999', recipient_user_id: null }]) };
    }
    if (u.includes('/rest/v1/otp_verifications') && opts.method === 'PATCH') {
      patchedOtpPayloads.push(JSON.parse(opts.body));
      return { ok: true, status: 200, json: async () => ([]) };
    }
    if (u.includes('/rest/v1/otp_verifications')) {
      if (u.includes('44444444-4444-4444-4444-444444444444')) {
        return { ok: true, status: 200, json: async () => ([{
          id: '44444444-4444-4444-4444-444444444444',
          purpose: 'client_doc_access',
          target_id: 'c1',
          otp_hash: sampleOtpHash,
          expires_at: new Date(Date.now() + 600_000).toISOString(),
          consumed_at: null,
          failed_attempts: 4,
        }]) };
      }
      return { ok: true, status: 200, json: async () => ([{
        id: '33333333-3333-3333-3333-333333333333',
        purpose: 'client_doc_access',
        target_id: 'c1',
        otp_hash: sampleOtpHash,
        expires_at: new Date(Date.now() + 600_000).toISOString(),
        consumed_at: null,
        failed_attempts: 0,
      }]) };
    }
    if (u.includes('/rest/v1/clients')) {
      return { ok: true, status: 200, json: async () => ([{ id: 'c1', name: 'Acme Ltd', phone: '9876543210' }]) };
    }
    return { ok: true, status: 200, json: async () => ([]) };
  };

  const pms = require('../api/pms.js');

  // 1. All 8 admin-only actions must return 403 for employee
  for (const action of [
    'create-task',
    'reassign',
    'notification-create',
    'client-doc-save',
    'sync-upcoming-due-alerts',
    'send-invoice-email',
    'bulk-import-excel',
    'whatsapp',
  ]) {
    const r = makeRes();
    await pms({ method: 'POST', query: { action }, headers: { authorization: 'Bearer emp-jwt' }, body: {} }, r);
    assert.equal(r.statusCode, 403, `Employee must get 403 on ${action}`);
  }

  // 2. notification-read scoped strictly to actor's own id
  const ownNotif = makeRes();
  await pms({ method: 'POST', query: { action: 'notification-read' }, headers: { authorization: 'Bearer emp-jwt' }, body: { notificationId: '11111111-1111-1111-1111-111111111111' } }, ownNotif);
  assert.equal(ownNotif.statusCode, 200);

  const otherNotif = makeRes();
  await pms({ method: 'POST', query: { action: 'notification-read' }, headers: { authorization: 'Bearer emp-jwt' }, body: { notificationId: '22222222-2222-2222-2222-222222222222' } }, otherNotif);
  assert.equal(otherNotif.statusCode, 403);

  // 3. Durable OTP failed_attempts lockout (5th wrong attempt locks challenge with 429)
  const lockRes = makeRes();
  await pms({ method: 'POST', query: { action: 'client-doc-verify-otp' }, headers: {}, body: { challengeId: '44444444-4444-4444-4444-444444444444', otpCode: '000000' } }, lockRes);
  assert.equal(lockRes.statusCode, 429);
  assert.equal(patchedOtpPayloads[0].failed_attempts, 5);
  assert.ok(patchedOtpPayloads[0].consumed_at);

  // 4. Valid client-doc OTP sets HttpOnly; Secure; SameSite=Lax cookie and omits raw token from JSON
  const okOtp = makeRes();
  await pms({ method: 'POST', query: { action: 'client-doc-verify-otp' }, headers: {}, body: { challengeId: '33333333-3333-3333-3333-333333333333', otpCode: '654321' } }, okOtp);
  assert.equal(okOtp.statusCode, 200);
  const setCookie = okOtp.headers['set-cookie'] || '';
  assert.match(setCookie, /ks_client_doc_session=/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /Secure/i);
  assert.match(setCookie, /SameSite=Lax/i);
  assert.equal('token' in okOtp.body, false, 'Raw token must not be exposed in JSON body');

  // 5. client-doc-list authenticates using the HttpOnly cookie
  const cookiePair = setCookie.split(';')[0];
  const docList = makeRes();
  await pms({ method: 'GET', query: { action: 'client-doc-list' }, headers: { cookie: cookiePair } }, docList);
  assert.equal(docList.statusCode, 200);
});
