const crypto = require('node:crypto');
const {
  getTraceContext,
  logEvent,
  fetchWithTimeout,
  callWithResilience,
  respondWithETag,
  parsePagination,
  paginateArray,
  getIdempotencyKey,
} = require('./_observability');

let nodemailer = null;
try {
  nodemailer = require('nodemailer');
} catch {
  nodemailer = null;
}

function getEnvConfig() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const signingCurrent = process.env.APP_SIGNING_SECRET_CURRENT || serviceKey;
  const signingPrevious = process.env.APP_SIGNING_SECRET_PREVIOUS || '';
  return {
    url: process.env.SUPABASE_URL || '',
    serviceKey,
    anonKey: process.env.SUPABASE_ANON_KEY || '',
    signingSecrets: [signingCurrent, signingPrevious].filter(Boolean),
    turnstileSecret: process.env.TURNSTILE_SECRET_KEY || '',
    admins: String(process.env.SUPABASE_ADMIN_EMAILS || 'info@cakiran.co.in,kirankshinde@cakiran.co.in')
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean),
    cronSecret: process.env.CRON_SECRET || '',
    mailbox: process.env.COMMON_MAILBOX_EMAIL || process.env.SMTP_USER || 'info@cakiran.co.in',
  };
}

function getClientIp(req) {
  return String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
}

function checkRateLimit(bucket, maxRequests, windowMs) {
  globalThis.__ksRateBuckets = globalThis.__ksRateBuckets || new Map();
  const now = Date.now();
  const recent = (globalThis.__ksRateBuckets.get(bucket) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxRequests) return false;
  recent.push(now);
  globalThis.__ksRateBuckets.set(bucket, recent);
  return true;
}

async function checkBotProtection(req, cfg, body) {
  // 1. Silent honeypot trap (real humans leave hidden field empty)
  if (body && typeof body.website === 'string' && body.website.trim().length > 0) {
    return { ok: false, status: 400, error: 'Automated submission rejected.' };
  }
  // 2. Minimum form-fill elapsed time when client supplies timestamp
  if (body && Number(body.formLoadedAt) > 0) {
    const elapsedMs = Date.now() - Number(body.formLoadedAt);
    if (elapsedMs >= 0 && elapsedMs < 800) {
      return { ok: false, status: 400, error: 'Submission too fast. Please review your details and try again.' };
    }
  }
  // 3. Optional Cloudflare Turnstile verification when configured on server
  if (cfg.turnstileSecret) {
    const token = String(body?.turnstileToken || req.headers?.['cf-turnstile-response'] || '').trim();
    if (!token) {
      return { ok: false, status: 403, error: 'Bot verification challenge required.' };
    }
    try {
      const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          secret: cfg.turnstileSecret,
          response: token,
          remoteip: getClientIp(req),
        }),
      });
      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyData.success) {
        return { ok: false, status: 403, error: 'Bot verification failed. Please retry.' };
      }
    } catch {
      return { ok: false, status: 503, error: 'Bot verification service unavailable. Please retry.' };
    }
  }
  return { ok: true };
}

function signHmacWithRing(cfg, payload) {
  const key = cfg.signingSecrets[0] || cfg.serviceKey;
  return crypto.createHmac('sha256', key).update(payload).digest('hex');
}

function verifyHmacWithRing(cfg, payload, candidateHex) {
  const keys = cfg.signingSecrets.length ? cfg.signingSecrets : [cfg.serviceKey];
  const candidate = Buffer.from(String(candidateHex || ''), 'hex');
  if (!candidate.length) return false;
  for (const key of keys) {
    if (!key) continue;
    const expected = Buffer.from(crypto.createHmac('sha256', key).update(payload).digest('hex'), 'hex');
    if (expected.length === candidate.length && crypto.timingSafeEqual(expected, candidate)) {
      return true;
    }
  }
  return false;
}

async function sbBatchInsert(cfg, table, rows, chunkSize = 50) {
  if (!Array.isArray(rows) || !rows.length) return 0;
  let inserted = 0;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    await sbRest(cfg, table, { method: 'POST', prefer: 'return=minimal', body: chunk });
    inserted += chunk.length;
  }
  return inserted;
}

const CLIENT_DOC_COOKIE = 'ks_client_doc_session';
const MAX_OTP_ATTEMPTS = 5;

function parseCookies(req) {
  const raw = String(req.headers?.cookie || '');
  const out = {};
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function setClientDocCookie(res, token) {
  const cookie = `${CLIENT_DOC_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=7200`;
  if (typeof res.setHeader === 'function') res.setHeader('Set-Cookie', cookie);
}

function clearClientDocCookie(res) {
  const cookie = `${CLIENT_DOC_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
  if (typeof res.setHeader === 'function') res.setHeader('Set-Cookie', cookie);
}

function isValidUuid(val) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val || '').trim());
}

function isValidEmail(val) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val || '').trim());
}

async function handleFailedOtpAttempt(cfg, ch, res, label = 'Incorrect 6-digit OTP') {
  const nextAttempts = Number(ch.failed_attempts || 0) + 1;
  const locked = nextAttempts >= MAX_OTP_ATTEMPTS;
  const patch = { failed_attempts: nextAttempts };
  if (locked) patch.consumed_at = new Date().toISOString();
  await sbRest(cfg, `otp_verifications?id=eq.${encodeURIComponent(ch.id)}`, {
    method: 'PATCH',
    body: patch,
  }).catch(() => null);
  if (locked) {
    return res.status(429).json({ error: 'Too many invalid OTP attempts. Challenge locked — please request a new OTP.' });
  }
  const remaining = MAX_OTP_ATTEMPTS - nextAttempts;
  return res.status(400).json({ error: `${label}. ${remaining} attempt(s) remaining.` });
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body || '{}');
    } catch {
      return {};
    }
  }
  return req.body;
}

async function sbRest(cfg, path, options = {}) {
  const { method = 'GET', body, prefer } = options;
  const headers = {
    apikey: cfg.serviceKey,
    Authorization: `Bearer ${cfg.serviceKey}`,
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (prefer) {
    headers.Prefer = prefer;
  }
  const res = await fetchWithTimeout(`${cfg.url}/rest/v1/${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }, 8000);
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = (data && (data.message || data.error || data.hint)) || `Supabase error (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

async function sbRpc(cfg, fnName, args) {
  return sbRest(cfg, `rpc/${fnName}`, {
    method: 'POST',
    body: args || {},
  });
}

async function resolveActor(req, cfg) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return { authenticated: false, isAdmin: false, userId: null, email: '', role: 'guest' };
  const token = auth.slice(7).trim();
  const check = await fetch(`${cfg.url}/auth/v1/user`, {
    headers: { apikey: cfg.anonKey, Authorization: `Bearer ${token}` },
  });
  if (!check.ok) return { authenticated: false, isAdmin: false, userId: null, email: '', role: 'guest' };
  const user = await check.json();
  const email = String(user.email || '').toLowerCase();
  let dbRole = String(user.user_metadata?.role || 'employee').toLowerCase();
  let empProfile = null;

  try {
    let empRows = await sbRest(
      cfg,
      `employees?select=id,name,designation,work_email,role,is_active&auth_user_id=eq.${encodeURIComponent(user.id)}&limit=1`
    );
    if ((!Array.isArray(empRows) || empRows.length === 0) && email) {
      empRows = await sbRest(
        cfg,
        `employees?select=id,name,designation,work_email,role,is_active&work_email=eq.${encodeURIComponent(email)}&limit=1`
      );
    }
    if (Array.isArray(empRows) && empRows[0]) {
      empProfile = empRows[0];
      if (empProfile.role) dbRole = String(empProfile.role).toLowerCase();
    }
  } catch {
    // Fallback cleanly to metadata / admin allowlist
  }

  const isAdmin =
    cfg.admins.includes(email) || ['admin', 'partner', 'ca', 'superadmin'].includes(dbRole);
  return {
    authenticated: true,
    isAdmin,
    userId: user.id,
    email,
    role: isAdmin ? 'admin' : dbRole || 'employee',
    employeeId: empProfile?.id || null,
    employeeName: empProfile?.name || user.user_metadata?.name || email.split('@')[0],
    designation: empProfile?.designation || (isAdmin ? 'Partner / Admin' : 'CA Staff'),
  };
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function getIndianFyCode(date = new Date()) {
  const m = date.getMonth() + 1;
  const y = date.getFullYear();
  const start = m >= 4 ? y : y - 1;
  const end = start + 1;
  return `${String(start).slice(-2)}-${String(end).slice(-2)}`;
}

function computeNextRunDate(currentIso, frequency) {
  const d = new Date(`${currentIso}T00:00:00Z`);
  if (frequency === 'monthly') d.setUTCMonth(d.getUTCMonth() + 1);
  else if (frequency === 'quarterly') d.setUTCMonth(d.getUTCMonth() + 3);
  else d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

function formatPeriodLabel(dateIso, frequency) {
  const d = new Date(`${dateIso}T00:00:00Z`);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (frequency === 'monthly') {
    return `${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }
  const fy = getIndianFyCode(d);
  if (frequency === 'quarterly') {
    const m = d.getUTCMonth() + 1;
    const q = m >= 4 && m <= 6 ? 'Q1' : m >= 7 && m <= 9 ? 'Q2' : m >= 10 && m <= 12 ? 'Q3' : 'Q4';
    return `${q} FY${fy}`;
  }
  return `FY ${fy}`;
}

const VALID_STATUS_MAP = {
  'on board': 'On Board',
  todo: 'On Board',
  pending: 'Pending',
  'in process': 'In Process',
  'in-progress': 'In Process',
  'pending with employee': 'Pending with Employee',
  rechecking: 'Rechecking',
  'in-review': 'Rechecking',
  'pending from client': 'Pending from Client',
  'pending from department': 'Pending from Department',
  'pending for approval': 'Pending for Approval',
  'pending by ca kiran shinde sir': 'Pending by CA Kiran Shinde Sir',
  completed: 'Completed',
};

function mapStatus(raw) {
  const key = String(raw || '').trim().toLowerCase();
  return VALID_STATUS_MAP[key] || 'On Board';
}

function computeInvoiceTotals(lineItems, entity, gstMode) {
  const subtotal = round2(
    (lineItems || []).reduce((acc, item) => acc + Number(item.fee || 0) * Number(item.quantity || 1), 0)
  );
  if (!entity?.gst_enabled || gstMode === 'none') {
    return { gstMode: 'none', subtotal, cgst: 0, sgst: 0, igst: 0, total: subtotal };
  }
  if (gstMode === 'igst') {
    const igst = round2(subtotal * 0.18);
    return { gstMode: 'igst', subtotal, cgst: 0, sgst: 0, igst, total: round2(subtotal + igst) };
  }
  const cgst = round2(subtotal * 0.09);
  const sgst = round2(subtotal * 0.09);
  return { gstMode: 'cgst_sgst', subtotal, cgst, sgst, igst: 0, total: round2(subtotal + cgst + sgst) };
}

function buildCalendarSyncPayload(taskTitle, clientName, dueDateIso, remark) {
  const cleanDate = String(dueDateIso || '').replace(/-/g, '');
  const d = new Date(`${dueDateIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  const nextClean = d.toISOString().slice(0, 10).replace(/-/g, '');
  const summary = `[CA Follow-Up] ${clientName} — ${taskTitle}`;
  const details = `${remark || 'Compliance follow-up scheduled via FinSync OS'}\nManaged by Kiran K. Shinde & Co.`;
  const deepLinkUrl =
    `https://calendar.google.com/calendar/render?action=TEMPLATE` +
    `&text=${encodeURIComponent(summary)}` +
    `&dates=${cleanDate}/${nextClean}` +
    `&details=${encodeURIComponent(details)}`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kiran K. Shinde & Co.//FinSync OS//EN',
    'BEGIN:VEVENT',
    `UID:finsync-${Date.now()}@cakiran.co.in`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${cleanDate}`,
    `DTEND;VALUE=DATE:${nextClean}`,
    `SUMMARY:${summary.replace(/\r?\n/g, ' ')}`,
    `DESCRIPTION:${details.replace(/\r?\n/g, '\\n')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  return { mode: 'ics_fallback', eventId: `ics-${cleanDate}`, deepLinkUrl, icsContent };
}

function hashOtp(otp) {
  const salt = crypto.randomBytes(8).toString('hex');
  const digest = crypto.createHash('sha256').update(`${salt}:${otp}`).digest('hex');
  return `${salt}:${digest}`;
}

function verifyOtp(otp, storedHash) {
  const [salt, digest] = String(storedHash || '').split(':');
  if (!salt || !digest) return false;
  const candidate = crypto.createHash('sha256').update(`${salt}:${otp}`).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(digest, 'hex'), Buffer.from(candidate, 'hex'));
}

function signTimeApproval(cfg, clientTaskId, userId, otpId) {
  const exp = Date.now() + 15 * 60 * 1000;
  const payload = `${clientTaskId}:${userId}:${otpId}:${exp}`;
  const sig = signHmacWithRing(cfg, payload);
  return Buffer.from(`${payload}:${sig}`).toString('base64url');
}

function verifyTimeApproval(cfg, token, clientTaskId, userId) {
  try {
    const raw = Buffer.from(String(token || ''), 'base64url').toString('utf8');
    const parts = raw.split(':');
    if (parts.length !== 5) return false;
    const [tId, uId, otpId, expStr, sig] = parts;
    if (tId !== String(clientTaskId) || uId !== String(userId)) return false;
    if (Date.now() > Number(expStr)) return false;
    return verifyHmacWithRing(cfg, `${tId}:${uId}:${otpId}:${expStr}`, sig);
  } catch {
    return false;
  }
}

async function sendOtpEmail(cfg, toEmail, otp, invoiceId, action) {
  const smtpPass = process.env.SMTP_PASS || '';
  const smtpUser = process.env.SMTP_USER || cfg.mailbox;
  const smtpHost = process.env.SMTP_HOST || 'smtp.zoho.in';
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const smtpSecure = String(process.env.SMTP_SECURE || 'true') === 'true';
  const smtpFrom = process.env.SMTP_FROM || `"Kiran K. Shinde & Co." <${cfg.mailbox}>`;

  if (!nodemailer || !smtpPass || smtpPass.includes('your_zoho_app_password')) {
    return { sent: false, deliveryMode: 'smtp_unconfigured' };
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    auth: { user: smtpUser, pass: smtpPass },
  });

  await transporter.sendMail({
    from: smtpFrom,
    to: toEmail,
    subject: `[FinSync OS OTP] ${otp} — Confirm ${action} (${invoiceId})`,
    text: `Your 6-digit verification OTP to confirm '${action}' for invoice ${invoiceId} is: ${otp}. Valid for 10 minutes.`,
    html: `<div style="font-family:sans-serif;padding:16px"><h3>FinSync OS Settlement Verification</h3><p>Invoice: <strong>${invoiceId}</strong></p><p>Action: <strong>${action}</strong></p><p style="font-size:24px;letter-spacing:4px;font-weight:bold;color:#1d4ed8">${otp}</p><p>Valid for 10 minutes via ${cfg.mailbox}.</p></div>`,
  });

  return { sent: true, deliveryMode: 'smtp' };
}

async function getOneDriveToken() {
  const clientIdOd = process.env.ONEDRIVE_CLIENT_ID || '';
  const clientSecretOd = process.env.ONEDRIVE_CLIENT_SECRET || '';
  const refreshTokenOd = process.env.ONEDRIVE_REFRESH_TOKEN || '';
  const rootFolder = (process.env.ONEDRIVE_ROOT_FOLDER || 'CA_Client_Vault').replace(/^\/+|\/+$/g, '');
  if (!clientIdOd || !clientSecretOd || !refreshTokenOd) {
    return { configured: false, accessToken: '', rootFolder };
  }
  const tokenRes = await callWithResilience('onedrive', () =>
    fetchWithTimeout('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientIdOd,
        client_secret: clientSecretOd,
        refresh_token: refreshTokenOd,
        grant_type: 'refresh_token',
        scope: 'Files.ReadWrite offline_access',
      }),
    }, 8000),
    { retries: 1, baseDelayMs: 250 }
  );
  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || 'OneDrive token refresh failed');
  }
  return { configured: true, accessToken: tokenData.access_token, rootFolder };
}

function signClientPortalToken(cfg, clientId, phone) {
  const exp = Date.now() + 2 * 60 * 60 * 1000;
  const payload = `${clientId}|${phone}|${exp}`;
  const sig = signHmacWithRing(cfg, payload);
  return Buffer.from(`${payload}|${sig}`).toString('base64url');
}

function verifyClientPortalToken(cfg, token) {
  try {
    const raw = Buffer.from(String(token || ''), 'base64url').toString('utf8');
    const parts = raw.split('|');
    if (parts.length !== 4) return null;
    const [clientId, phone, expStr, sig] = parts;
    if (!clientId || Date.now() > Number(expStr)) return null;
    if (!verifyHmacWithRing(cfg, `${clientId}|${phone}|${expStr}`, sig)) return null;
    return { clientId, phone };
  } catch {
    return null;
  }
}

function extractYoutubeId(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  const m = raw.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return raw;
  return '';
}

function advanceReminderDate(dateStr, frequency) {
  const d = new Date(`${String(dateStr || new Date().toISOString().slice(0, 10))}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  if (frequency === 'Monthly') d.setUTCMonth(d.getUTCMonth() + 1);
  else if (frequency === 'Quarterly') d.setUTCMonth(d.getUTCMonth() + 3);
  else if (frequency === 'Half-Yearly') d.setUTCMonth(d.getUTCMonth() + 6);
  else if (frequency === 'Yearly') d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

async function handleBootstrap(cfg, actor) {
  const [tasksMaster, odsWorkflows, billingEntities, employees, clients, clientTasksRaw, recurrenceRaw, taskLogsRaw, invoicesRaw, subassignmentsRaw, notificationsRaw, clientDocsRaw, trainingVideosRaw, officeRemindersRaw, attendanceRaw, monthlyReviewsRaw, biometricPunchesRaw] =
    await Promise.all([
      sbRest(cfg, 'tasks_master?select=*&order=id.asc'),
      sbRest(cfg, 'ods_workflow_templates?select=*&order=sheet_index.asc').catch(() => []),
      sbRest(cfg, 'billing_entities?select=*&order=default.desc'),
      sbRest(cfg, 'employees?select=*&order=name.asc'),
      sbRest(cfg, 'clients?select=*&order=name.asc'),
      sbRest(cfg, 'client_tasks?select=*&order=created_at.desc'),
      sbRest(cfg, 'recurrence_templates?select=*&order=next_run_date.asc'),
      sbRest(cfg, 'task_logs?select=*&order=created_at.desc'),
      sbRest(cfg, 'invoices?select=*&order=created_at.desc'),
      sbRest(cfg, 'task_subassignments?select=*&order=created_at.asc').catch(() => []),
      sbRest(cfg, 'admin_notifications?select=*&order=event_date.asc,created_at.desc').catch(() => []),
      sbRest(cfg, 'client_documents?select=*&order=created_at.desc').catch(() => []),
      sbRest(cfg, 'training_videos?select=*&order=sort_order.asc,created_at.desc').catch(() => []),
      sbRest(cfg, 'office_reminders?select=*&order=next_due_date.asc').catch(() => []),
      sbRest(cfg, 'employee_attendance?select=*&order=work_date.desc,created_at.desc').catch(() => []),
      sbRest(cfg, 'employee_monthly_reviews?select=*&order=month_key.desc,created_at.desc').catch(() => []),
      sbRest(cfg, 'biometric_punches?select=*&order=punched_at.desc&limit=300').catch(() => []),
    ]);

  const taskMap = new Map((tasksMaster || []).map((t) => [t.id, t]));
  const normalizedEmployees = (employees || []).map((e) => {
    const base = {
      ...e,
      is_active: e.is_active ?? e.status !== 'Exited',
    };
    delete base.managed_password;
    return base;
  });
  const empMap = new Map(normalizedEmployees.map((e) => [e.id, e]));
  const clientMap = new Map((clients || []).map((c) => [c.id, c]));
  const beMap = new Map((billingEntities || []).map((b) => [b.id, b]));

  const subassignmentsByTaskId = {};
  for (const sa of subassignmentsRaw || []) {
    const emp = sa.assignee_id ? empMap.get(sa.assignee_id) : undefined;
    const item = {
      ...sa,
      assignee_name: emp?.name || 'Unassigned',
      assignee_email: emp?.work_email || null,
    };
    subassignmentsByTaskId[sa.client_task_id] = subassignmentsByTaskId[sa.client_task_id] || [];
    subassignmentsByTaskId[sa.client_task_id].push(item);
  }

  const clientTasks = (clientTasksRaw || []).map((row) => {
    const tm = taskMap.get(row.task_master_id);
    const cl = clientMap.get(row.client_id);
    const emp = row.assignee_id ? empMap.get(row.assignee_id) : undefined;
    return {
      id: row.id,
      client_id: row.client_id,
      client_name: cl?.name || row.client_id,
      client_phone: cl?.phone || null,
      client_email: cl?.email || null,
      client_gstin: cl?.gstin || null,
      client_state_code: cl?.state_code || '27',
      task_master_id: row.task_master_id,
      task_name: tm?.name || `Task #${row.task_master_id}`,
      department_id: tm?.department_id || 0,
      department_name: tm?.department_name || 'General',
      hsn_sac: tm?.hsn_sac || '998232',
      udin_required: Boolean(tm?.udin_required),
      is_recurring: Boolean(tm?.is_recurring),
      frequency: tm?.frequency || null,
      is_legacy_tax: Boolean(tm?.is_legacy_tax),
      ods_workflow_id: tm?.ods_workflow_id || null,
      sop_steps: Array.isArray(tm?.sop_steps) ? tm.sop_steps : [],
      assignee_id: row.assignee_id || null,
      assignee_name: emp?.name || 'Unassigned',
      assignee_email: emp?.work_email || null,
      status: mapStatus(row.status),
      due_date: row.due_date || null,
      period_label: row.period_label || null,
      billing_status: row.billing_status || 'unbilled',
      time_spent_minutes: Number(row.time_spent_minutes || 0),
      latest_remark: row.latest_remark || null,
      recurrence_template_id: row.recurrence_template_id || null,
      udin_number: row.udin_number || null,
      gcal_event_id: row.gcal_event_id || null,
      completed_at: row.completed_at || null,
      updated_at: row.updated_at || null,
      subassignments: subassignmentsByTaskId[row.id] || [],
    };
  });

  const empByAuthId = new Map(
    normalizedEmployees.filter((e) => e.auth_user_id).map((e) => [e.auth_user_id, e])
  );
  const logsByTaskId = {};
  for (const log of taskLogsRaw || []) {
    const actorEmp = log.user_id ? empByAuthId.get(log.user_id) : undefined;
    logsByTaskId[log.client_task_id] = logsByTaskId[log.client_task_id] || [];
    logsByTaskId[log.client_task_id].push({
      ...log,
      actor_name: actorEmp?.name || log.actor_name || 'Staff / CA',
    });
  }

  const recurrenceTemplates = (recurrenceRaw || []).map((r) => ({
    id: r.id,
    client_id: r.client_id,
    client_name: clientMap.get(r.client_id)?.name || r.client_id,
    task_master_id: r.task_master_id,
    task_name: taskMap.get(r.task_master_id)?.name || `Task #${r.task_master_id}`,
    assignee_id: r.assignee_id || null,
    assignee_name: r.assignee_id ? empMap.get(r.assignee_id)?.name || 'Unassigned' : 'Unassigned',
    frequency: r.frequency,
    next_run_date: r.next_run_date,
    last_generated_period: r.last_generated_period || null,
    is_active: Boolean(r.is_active),
  }));

  const invoices = (invoicesRaw || []).map((inv) => {
    const be = inv.billing_entity_id ? beMap.get(inv.billing_entity_id) : undefined;
    return {
      ...inv,
      invoice_number: inv.invoice_number || inv.id,
      invoice_type: inv.invoice_type || 'final',
      billing_entity_id: inv.billing_entity_id || 'kks_gst',
      billing_entity_name: be?.name || 'Kiran K. Shinde & Co.',
      billing_entity_prefix: be?.prefix || 'KKS',
      task_ids: Array.isArray(inv.task_ids) ? inv.task_ids : [],
      line_items: Array.isArray(inv.line_items) ? inv.line_items : [],
      gst_mode: inv.gst_mode || 'cgst_sgst',
      subtotal: Number(inv.subtotal ?? inv.amount ?? 0),
      cgst: Number(inv.cgst || 0),
      sgst: Number(inv.sgst || 0),
      igst: Number(inv.igst || 0),
      total: Number(inv.total ?? inv.amount ?? 0),
      settlement_status: inv.settlement_status || (inv.status === 'Paid' ? 'settled' : 'unpaid'),
    };
  });

  let pendingTimeOtps = [];
  if (actor.isAdmin) {
    try {
      const twoHoursAgoIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
      const otpRows = await sbRest(
        cfg,
        `otp_verifications?select=id,purpose,target_id,target_email,payload,expires_at,created_at&purpose=in.(manual_time_entry,bank_audit_checkin)&consumed_at=is.null&created_at=gt.${encodeURIComponent(twoHoursAgoIso)}&order=created_at.desc`
      );
      pendingTimeOtps = Array.isArray(otpRows) ? otpRows : [];
    } catch {
      pendingTimeOtps = [];
    }
  }

  const todayMs = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`).getTime();
  const upcomingDueAlerts = clientTasks
    .filter((t) => t.status !== 'Completed' && t.due_date)
    .map((t) => {
      const dueMs = new Date(`${String(t.due_date).slice(0, 10)}T00:00:00Z`).getTime();
      const daysLeft = Math.round((dueMs - todayMs) / 86400000);
      return { ...t, days_left: daysLeft };
    })
    .filter((t) => t.days_left <= 7)
    .sort((a, b) => a.days_left - b.days_left);

  const visibleAttendance = actor.isAdmin
    ? (attendanceRaw || [])
    : (attendanceRaw || []).filter((a) => a.employee_id === actor.employeeId);

  const visibleReviews = actor.isAdmin
    ? (monthlyReviewsRaw || [])
    : (monthlyReviewsRaw || []).filter((r) => r.employee_id === actor.employeeId && r.slip_status === 'PUBLISHED');

  const visiblePunches = actor.isAdmin
    ? (biometricPunchesRaw || [])
    : (biometricPunchesRaw || []).filter((p) => p.employee_id === actor.employeeId);

  return {
    mode: 'supabase_live',
    actor,
    tasksMaster: tasksMaster || [],
    odsWorkflows: odsWorkflows || [],
    billingEntities: billingEntities || [],
    employees: normalizedEmployees,
    clients: clients || [],
    clientTasks,
    recurrenceTemplates,
    logsByTaskId,
    subassignmentsByTaskId,
    notifications: notificationsRaw || [],
    pendingTimeOtps,
    invoices,
    clientDocuments: clientDocsRaw || [],
    trainingVideos: trainingVideosRaw || [],
    officeReminders: officeRemindersRaw || [],
    attendanceLogs: visibleAttendance,
    monthlyReviews: visibleReviews,
    biometricPunches: visiblePunches,
    upcomingDueAlerts,
  };
}

async function recordAttendancePunch(cfg, { employeeId, biometricUserId = null, direction = 'AUTO', source = 'BIOMETRIC_THUMB', deviceName = 'Office Biometric Machine', punchedAtIso = null, rawPayload = {} }) {
  const tsIso = punchedAtIso ? new Date(punchedAtIso).toISOString() : new Date().toISOString();
  const workDate = tsIso.slice(0, 10);

  let finalDir = String(direction || 'AUTO').toUpperCase();
  if (finalDir !== 'IN' && finalDir !== 'OUT') {
    const latest = await sbRest(
      cfg,
      `biometric_punches?select=punch_direction&employee_id=eq.${encodeURIComponent(employeeId)}&work_date=eq.${workDate}&order=punched_at.desc&limit=1`
    ).catch(() => []);
    finalDir = latest?.[0]?.punch_direction === 'IN' ? 'OUT' : 'IN';
  }

  const punchRows = await sbRest(cfg, 'biometric_punches', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      employee_id: employeeId,
      biometric_user_id: biometricUserId,
      punch_direction: finalDir,
      source,
      device_name: deviceName,
      punched_at: tsIso,
      work_date: workDate,
      raw_payload: rawPayload,
    },
  });

  const empPatch = {
    is_online: finalDir === 'IN',
    last_seen_at: tsIso,
  };
  if (finalDir === 'IN') empPatch.last_login_at = tsIso;
  else empPatch.last_logout_at = tsIso;

  await sbRest(cfg, `employees?id=eq.${encodeURIComponent(employeeId)}`, {
    method: 'PATCH',
    body: empPatch,
  });

  // Update daily attendance summary (first IN -> latest OUT)
  const existingAtt = await sbRest(
    cfg,
    `employee_attendance?select=*&employee_id=eq.${encodeURIComponent(employeeId)}&work_date=eq.${workDate}&attendance_type=eq.OFFICE&limit=1`
  ).catch(() => []);
  const att = existingAtt?.[0];
  if (!att) {
    await sbRest(cfg, 'employee_attendance', {
      method: 'POST',
      prefer: 'return=minimal',
      body: {
        employee_id: employeeId,
        work_date: workDate,
        attendance_type: 'OFFICE',
        check_in_at: tsIso,
        check_out_at: finalDir === 'OUT' ? tsIso : null,
        total_minutes: 0,
        notes: `${source} (${deviceName})`,
      },
    }).catch(() => null);
  } else {
    const checkInMs = new Date(att.check_in_at || tsIso).getTime();
    const outMs = finalDir === 'OUT' ? new Date(tsIso).getTime() : (att.check_out_at ? new Date(att.check_out_at).getTime() : null);
    const totalMins = outMs && outMs > checkInMs ? Math.round((outMs - checkInMs) / 60000) : Number(att.total_minutes || 0);
    const otMins = Math.max(0, totalMins - 480);
    await sbRest(cfg, `employee_attendance?id=eq.${encodeURIComponent(att.id)}`, {
      method: 'PATCH',
      body: {
        check_out_at: finalDir === 'OUT' ? tsIso : att.check_out_at,
        total_minutes: totalMins,
        overtime_minutes: otMins > 0 ? otMins : att.overtime_minutes,
        notes: `${source} (${deviceName})`,
      },
    }).catch(() => null);
  }

  return Array.isArray(punchRows) ? punchRows[0] : punchRows;
}

module.exports = async function handler(req, res) {
  const trace = getTraceContext(req, res);
  res.setHeader('Cache-Control', 'no-store');
  const cfg = getEnvConfig();
  if (!cfg.url || !cfg.serviceKey || !cfg.anonKey) {
    logEvent({ level: 'error', route: '/api/pms', trace, status: 500, error: 'Supabase config incomplete' });
    return res.status(500).json({ error: 'Supabase server configuration incomplete' });
  }

  const body = parseBody(req);
  const action = String(req.query.action || body.action || 'bootstrap').trim();
  const _origStatus = res.status.bind(res);
  res.status = (code) => {
    if (code >= 200) {
      logEvent({ level: code >= 500 ? 'error' : 'info', route: '/api/pms', action, trace, status: code });
    }
    return _origStatus(code);
  };

  if (action === 'onedrive-upload-session' && req.method === 'POST') {
    try {
      const actor = await resolveActor(req, cfg);
      const clientNameRaw = String(body.clientName || '').trim();
      const phoneDigits = String(body.phone || '').replace(/\D/g, '');
      if (!actor.authenticated) {
        const botCheck = await checkBotProtection(req, cfg, body);
        if (!botCheck.ok) {
          return res.status(botCheck.status).json({ error: botCheck.error });
        }
        if (clientNameRaw.length < 2 || phoneDigits.length < 10) {
          return res.status(400).json({ error: 'Valid client name and 10-digit phone number are required for portal uploads.' });
        }
        if (!checkRateLimit(`od-sess:${getClientIp(req)}`, 15, 10 * 60 * 1000)) {
          return res.status(429).json({ error: 'Too many upload requests. Please try again in a few minutes.' });
        }
      }

      const fileSize = Number(body.fileSize || 0);
      if (fileSize > 100 * 1024 * 1024) {
        return res.status(413).json({ error: 'File size exceeds 100 MB limit.' });
      }

      const rawFileName = String(body.fileName || `Document_${Date.now()}.pdf`).trim();
      const extMatch = rawFileName.toLowerCase().match(/\.([a-z0-9]+)$/);
      const allowedExts = new Set([
        'pdf', 'jpg', 'jpeg', 'png', 'webp', 'doc', 'docx',
        'xls', 'xlsx', 'csv', 'txt', 'zip', 'json', 'xml'
      ]);
      const dangerousExtRe = /\.(exe|dll|bat|cmd|ps1|sh|msi|vbs|js|mjs|cjs|php|py|rb|html|htm|svg|scr|com|jar)(?:\.|$)/i;
      if (!extMatch || !allowedExts.has(extMatch[1]) || dangerousExtRe.test(rawFileName)) {
        return res.status(400).json({ error: 'Unsupported or potentially dangerous file name/type. Upload PDF, Office, image, CSV, TXT, ZIP, JSON, or XML files only.' });
      }

      const od = await getOneDriveToken();
      if (!od.configured) {
        return res.status(200).json({ configured: false });
      }
      const rootFolder = od.rootFolder;

      const safeSeg = (v, fallback) =>
        String(v || fallback)
          .trim()
          .replace(/\.{2,}/g, '_')
          .replace(/[<>:"/\\|?*]/g, '_')
          .replace(/\s+/g, '_')
          .replace(/^[._]+|[._]+$/g, '')
          .slice(0, 80) || fallback;

      const clientSeg = safeSeg(clientNameRaw, 'Portal_Client');
      const fy = `FY_${getIndianFyCode()}`;
      const catSeg = safeSeg(body.category, 'General_Documents');
      const fileName = rawFileName
        .replace(/\.{2,}/g, '_')
        .replace(/[<>:"/\\|?*]/g, '_')
        .replace(/^\.+/, '')
        .slice(0, 120) || `Document_${Date.now()}.${extMatch[1]}`;

      const prefix = actor.authenticated ? rootFolder : `${rootFolder}/Portal_Uploads`;
      const drivePath = `${prefix}/${clientSeg}/${fy}/${catSeg}/${fileName}`;
      const encodedPath = drivePath.split('/').map(encodeURIComponent).join('/');
      const sessRes = await fetch(
        `https://graph.microsoft.com/v1.0/me/drive/root:/${encodedPath}:/createUploadSession`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${od.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            item: {
              '@microsoft.graph.conflictBehavior': 'rename',
              name: fileName,
            },
          }),
        }
      );
      const sessData = await sessRes.json().catch(() => ({}));
      if (!sessRes.ok || !sessData.uploadUrl) {
        return res.status(500).json({ error: sessData.error?.message || 'Failed to create OneDrive upload session' });
      }
      return res.status(200).json({
        configured: true,
        uploadUrl: sessData.uploadUrl,
        drivePath,
        fileName,
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (action === 'portal-upload' && req.method === 'POST') {
    try {
      const botCheck = await checkBotProtection(req, cfg, body);
      if (!botCheck.ok) {
        return res.status(botCheck.status).json({ error: botCheck.error });
      }
      if (!checkRateLimit(`portal-upload:${getClientIp(req)}`, 15, 10 * 60 * 1000)) {
        return res.status(429).json({ error: 'Too many submissions. Please try again in a few minutes.' });
      }
      const clientName = String(body.clientName || '').trim();
      const phone = String(body.phone || '').trim();
      const email = String(body.email || '').trim() || null;
      const category = String(body.category || 'General Documents').trim();
      const period = String(body.period || '').trim();
      const receiptId = String(body.receiptId || `RCPT-${Date.now()}`).trim();
      const files = Array.isArray(body.files) ? body.files.map((f) => String(f)) : [];
      const uploadedFiles = Array.isArray(body.uploadedFiles) ? body.uploadedFiles : [];
      if (!clientName || !phone) {
        return res.status(400).json({ error: 'clientName and phone required' });
      }

      const existingClients = await sbRest(cfg, 'clients?select=id,name,phone').catch(() => []);
      const digits10 = phone.replace(/\D/g, '').slice(-10);
      const matched = (existingClients || []).find((c) => {
        const cDigits = String(c.phone || '').replace(/\D/g, '').slice(-10);
        return (digits10 && cDigits === digits10) || String(c.name || '').trim().toLowerCase() === clientName.toLowerCase();
      });

      let clientId = matched?.id || null;
      let isNewClient = false;
      if (!clientId) {
        isNewClient = true;
        clientId = `portal-${Date.now()}`;
        await sbRest(cfg, 'clients', {
          method: 'POST',
          prefer: 'return=minimal',
          body: {
            id: clientId,
            name: clientName,
            entity: 'Portal Submission',
            phone,
            email,
            state_code: '27',
            status: 'New Client',
            is_active: true,
          },
        });
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      const fileText = files.length ? `${files.length} file(s): ${files.slice(0, 3).join(', ')}` : '1 file uploaded';
      await sbRest(cfg, 'admin_notifications', {
        method: 'POST',
        prefer: 'return=minimal',
        body: {
          kind: isNewClient ? 'new_client_upload' : 'client_upload',
          title: isNewClient ? `New Client Upload: ${clientName}` : `Document Upload: ${clientName}`,
          message: `${category}${period ? ` (${period})` : ''} • ${fileText} • Receipt ${receiptId}`,
          client_id: clientId,
          client_name: clientName,
          is_new_client: isNewClient,
          event_date: todayIso,
          priority: 1,
          is_read: false,
          metadata: { receiptId, phone, email, category, period, files, uploadedFiles },
        },
      });

      return res.status(200).json({ ok: true, clientId, isNewClient, receiptId });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (action === 'client-doc-request-otp' && req.method === 'POST') {
    try {
      const botCheck = await checkBotProtection(req, cfg, body);
      if (!botCheck.ok) {
        return res.status(botCheck.status).json({ error: botCheck.error });
      }
      const digits10 = String(body.phone || '').replace(/\D/g, '').slice(-10);
      if (digits10.length !== 10) {
        return res.status(400).json({ error: 'Please enter a valid 10-digit registered mobile number' });
      }
      const ip = getClientIp(req);
      if (!checkRateLimit(`otp:ip:${ip}`, 10, 10 * 60 * 1000) || !checkRateLimit(`otp:ph:${digits10}`, 4, 10 * 60 * 1000)) {
        return res.status(429).json({ error: 'Too many OTP requests. Please wait a few minutes and try again.' });
      }
      const clients = await sbRest(cfg, 'clients?select=id,name,phone,email,is_active&is_active=eq.true');
      const client = (clients || []).find((c) => String(c.phone || '').replace(/\D/g, '').slice(-10) === digits10);
      if (!client) {
        return res.status(404).json({ error: 'No active client found for this mobile number. Contact office.' });
      }
      const otp = String(crypto.randomInt(100000, 999999));
      const otpHash = hashOtp(otp);
      const expiresAtIso = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      const targetEmail = client.email || cfg.mailbox;
      const inserted = await sbRest(cfg, 'otp_verifications', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          purpose: 'client_doc_access',
          target_id: String(client.id),
          target_email: targetEmail,
          otp_hash: otpHash,
          expires_at: expiresAtIso,
        },
      });
      const ch = Array.isArray(inserted) ? inserted[0] : inserted;
      let deliveryMode = 'admin_desk';
      if (client.email) {
        const mailRes = await sendOtpEmail(cfg, client.email, otp, client.name, 'Client Document Vault Access').catch(() => ({ sent: false, deliveryMode: 'smtp_unconfigured' }));
        if (mailRes.sent) deliveryMode = 'email';
      }
      await sbRest(cfg, 'admin_notifications', {
        method: 'POST',
        prefer: 'return=minimal',
        body: {
          kind: 'system',
          title: `Client Portal OTP: ${client.name}`,
          message: `OTP ${otp} requested for Final_Shareable download (${digits10})`,
          client_id: client.id,
          client_name: client.name,
          event_date: new Date().toISOString().slice(0, 10),
          priority: 2,
          is_read: false,
          metadata: { purpose: 'client_doc_access', otp, phone: digits10 },
        },
      }).catch(() => null);

      const maskedEmail = client.email ? client.email.replace(/(.{2}).+(@.+)/, '$1***$2') : null;
      return res.status(200).json({
        ok: true,
        challengeId: ch.id,
        clientName: client.name,
        maskedPhone: `******${digits10.slice(-4)}`,
        maskedEmail,
        deliveryMode,
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (action === 'client-doc-logout' && req.method === 'POST') {
    clearClientDocCookie(res);
    return res.status(200).json({ ok: true });
  }

  if (action === 'client-doc-verify-otp' && req.method === 'POST') {
    try {
      const { challengeId, otpCode } = body;
      if (!isValidUuid(challengeId) || !/^\d{6}$/.test(String(otpCode || '').trim())) {
        return res.status(400).json({ error: 'Valid challengeId UUID and 6-digit OTP required' });
      }
      const rows = await sbRest(cfg, `otp_verifications?select=*&id=eq.${encodeURIComponent(challengeId)}&limit=1`);
      const ch = rows?.[0];
      if (!ch || ch.purpose !== 'client_doc_access') {
        return res.status(400).json({ error: 'Invalid OTP challenge' });
      }
      if (Number(ch.failed_attempts || 0) >= MAX_OTP_ATTEMPTS) {
        return res.status(429).json({ error: 'Challenge locked due to too many failed attempts. Request a new OTP.' });
      }
      if (ch.consumed_at || new Date(ch.expires_at).getTime() < Date.now()) {
        return res.status(400).json({ error: 'OTP expired or already used' });
      }
      if (!verifyOtp(String(otpCode).trim(), ch.otp_hash)) {
        return await handleFailedOtpAttempt(cfg, ch, res, 'Incorrect 6-digit OTP');
      }
      await sbRest(cfg, `otp_verifications?id=eq.${encodeURIComponent(ch.id)}`, {
        method: 'PATCH',
        body: { consumed_at: new Date().toISOString() },
      });
      const clients = await sbRest(cfg, `clients?select=id,name,phone,email&id=eq.${encodeURIComponent(ch.target_id)}&limit=1`);
      const client = clients?.[0];
      if (!client) return res.status(404).json({ error: 'Client not found' });
      const docs = await sbRest(
        cfg,
        `client_documents?select=id,fy_code,category,title,file_name,storage_provider,created_at&client_id=eq.${encodeURIComponent(client.id)}&folder_type=eq.Final_Shareable&order=created_at.desc`
      ).catch(() => []);
      const token = signClientPortalToken(cfg, client.id, client.phone || '');
      setClientDocCookie(res, token);
      return res.status(200).json({ ok: true, client, documents: docs || [] });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (action === 'client-doc-list' && (req.method === 'GET' || req.method === 'POST')) {
    try {
      const cookies = parseCookies(req);
      const token = cookies[CLIENT_DOC_COOKIE] || req.query.token || body.token || '';
      const claims = verifyClientPortalToken(cfg, token);
      if (!claims) return res.status(401).json({ error: 'Session expired. Verify OTP again.' });
      const docs = await sbRest(
        cfg,
        `client_documents?select=id,fy_code,category,title,file_name,storage_provider,created_at&client_id=eq.${encodeURIComponent(claims.clientId)}&folder_type=eq.Final_Shareable&order=created_at.desc`
      ).catch(() => []);
      return res.status(200).json({ ok: true, documents: docs || [] });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (action === 'client-doc-download' && req.method === 'POST') {
    try {
      const cookies = parseCookies(req);
      const claims = verifyClientPortalToken(cfg, cookies[CLIENT_DOC_COOKIE] || body.token || '');
      if (!claims) return res.status(401).json({ error: 'Session expired. Verify OTP again.' });
      const docId = String(body.documentId || '').trim();
      if (!docId) return res.status(400).json({ error: 'documentId required' });
      const rows = await sbRest(
        cfg,
        `client_documents?select=*&id=eq.${encodeURIComponent(docId)}&client_id=eq.${encodeURIComponent(claims.clientId)}&folder_type=eq.Final_Shareable&limit=1`
      );
      const doc = rows?.[0];
      if (!doc) return res.status(404).json({ error: 'Shareable document not found' });

      if (doc.external_url) {
        return res.status(200).json({ ok: true, downloadUrl: doc.external_url, fileName: doc.file_name });
      }
      if (doc.drive_path || doc.onedrive_item_id) {
        const od = await getOneDriveToken();
        if (!od.configured) {
          return res.status(503).json({ error: 'OneDrive vault credentials not configured on server yet.' });
        }
        const graphUrl = doc.onedrive_item_id
          ? `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(doc.onedrive_item_id)}`
          : `https://graph.microsoft.com/v1.0/me/drive/root:/${String(doc.drive_path).split('/').map(encodeURIComponent).join('/')}`;
        const itemRes = await fetch(graphUrl, {
          headers: { Authorization: `Bearer ${od.accessToken}` },
        });
        const itemData = await itemRes.json().catch(() => ({}));
        const dlUrl = itemData['@microsoft.graph.downloadUrl'];
        if (!itemRes.ok || !dlUrl) {
          return res.status(502).json({ error: itemData.error?.message || 'Unable to generate OneDrive download link' });
        }
        return res.status(200).json({ ok: true, downloadUrl: dlUrl, fileName: doc.file_name });
      }
      return res.status(404).json({ error: 'No download URL or OneDrive path linked to this document' });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (action === 'recurring') {
    const authHeader = req.headers.authorization || '';
    const isCron = Boolean(cfg.cronSecret && authHeader === `Bearer ${cfg.cronSecret}`);
    if (!isCron) {
      const actor = await resolveActor(req, cfg);
      if (!actor.authenticated) {
        return res.status(401).json({ error: 'Session expired — please re-login to Admin Panel.' });
      }
      if (!actor.isAdmin) {
        return res.status(403).json({
          error: `Recurring Engine requires Admin role (logged in as ${actor.email || 'staff'}). Set role='admin' in employees table or SUPABASE_ADMIN_EMAILS.`,
        });
      }
    }
    try {
      const asOf = String(req.query.asOf || body.asOf || new Date().toISOString().slice(0, 10));
      const data = await sbRpc(cfg, 'generate_due_recurring_tasks', { p_as_of: asOf });
      return res.status(200).json(data || { asOf, createdCount: 0, createdIds: [] });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (action === 'biometric-punch' && req.method === 'POST') {
    const bridgeSecret = process.env.TALLY_BRIDGE_TOKEN || '';
    const xBridge = String(req.headers['x-bridge-token'] || body.bridgeToken || '');
    const authHdr = req.headers.authorization || '';
    const matchesBridge = (() => {
      if (!bridgeSecret || !xBridge) return false;
      const a = Buffer.from(xBridge, 'utf8');
      const b = Buffer.from(bridgeSecret, 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    })();
    const isTrustedBridge = Boolean(
      matchesBridge ||
      (cfg.cronSecret && authHdr === `Bearer ${cfg.cronSecret}`)
    );
    if (!isTrustedBridge) {
      const a = await resolveActor(req, cfg);
      if (!a.authenticated || !a.isAdmin) {
        return res.status(401).json({ error: 'Unauthorized biometric punch' });
      }
    }
    try {
      const punchesInput = Array.isArray(body.punches) ? body.punches : [body];
      const emps = await sbRest(cfg, 'employees?select=id,name,biometric_user_id');
      const byBioId = new Map((emps || []).filter((e) => e.biometric_user_id).map((e) => [String(e.biometric_user_id).trim(), e]));
      const byEmpId = new Map((emps || []).map((e) => [String(e.id), e]));
      const recorded = [];
      const unmatched = [];

      for (const p of punchesInput) {
        const bioUid = p.biometricUserId ? String(p.biometricUserId).trim() : '';
        const emp = (p.employeeId && byEmpId.get(String(p.employeeId))) || (bioUid && byBioId.get(bioUid));
        if (!emp) {
          unmatched.push(bioUid || p.employeeId || 'unknown');
          continue;
        }
        const saved = await recordAttendancePunch(cfg, {
          employeeId: emp.id,
          biometricUserId: bioUid || emp.biometric_user_id || null,
          direction: p.direction || 'AUTO',
          source: ['BIOMETRIC_THUMB', 'RFID_CARD'].includes(p.source) ? p.source : 'BIOMETRIC_THUMB',
          deviceName: String(p.deviceName || 'Office Biometric Machine').trim(),
          punchedAtIso: p.punchedAt || null,
          rawPayload: p,
        });
        recorded.push(saved);
      }
      return res.status(200).json({ ok: true, recordedCount: recorded.length, unmatched, recorded });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  const actor = await resolveActor(req, cfg);
  if (!actor.authenticated) {
    return res.status(401).json({ error: 'Main Admin login required' });
  }

  try {
    if (action === 'bootstrap' && req.method === 'GET') {
      const payload = await handleBootstrap(cfg, actor);
      const pagination = parsePagination(req.query || {}, 50, 200);
      if (pagination.requested) {
        const pagedTasks = paginateArray(payload.clientTasks || [], pagination);
        const pagedClients = paginateArray(payload.clients || [], pagination);
        const pagedInvoices = paginateArray(payload.invoices || [], pagination);
        const pagedLogs = paginateArray(payload.taskLogs || [], pagination);
        payload.clientTasks = pagedTasks.items;
        payload.clients = pagedClients.items;
        payload.invoices = pagedInvoices.items;
        payload.taskLogs = pagedLogs.items;
        payload.pagination = {
          clientTasks: pagedTasks.pagination,
          clients: pagedClients.pagination,
          invoices: pagedInvoices.pagination,
          taskLogs: pagedLogs.pagination,
        };
      }
      res.setHeader('Vary', 'Authorization');
      return respondWithETag(req, res, payload, 'private, max-age=0, must-revalidate');
    }

    if (action === 'create-task' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can create tasks' });
      const clientId = String(body.clientId || '').trim();
      const taskMasterId = Number(body.taskMasterId);
      const assigneeId = body.assigneeId ? String(body.assigneeId) : null;
      const dueDate = String(body.dueDate || new Date().toISOString().slice(0, 10));
      const makeRecurring = Boolean(body.makeRecurring);
      const frequency = body.frequency ? String(body.frequency) : null;
      if (!clientId || !taskMasterId) {
        return res.status(400).json({ error: 'clientId and taskMasterId are required' });
      }

      let templateId = null;
      if (makeRecurring && frequency) {
        const upserted = await sbRest(cfg, 'recurrence_templates?on_conflict=client_id,task_master_id,frequency', {
          method: 'POST',
          prefer: 'return=representation,resolution=merge-duplicates',
          body: {
            client_id: clientId,
            task_master_id: taskMasterId,
            assignee_id: assigneeId,
            frequency,
            next_run_date: computeNextRunDate(dueDate, frequency),
            is_active: true,
          },
        });
        templateId = Array.isArray(upserted) && upserted[0] ? upserted[0].id : null;
      }

      const periodLabel = frequency ? formatPeriodLabel(dueDate, frequency) : null;
      const inserted = await sbRest(cfg, 'client_tasks', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          client_id: clientId,
          task_master_id: taskMasterId,
          assignee_id: assigneeId,
          status: 'On Board',
          due_date: dueDate,
          period_label: periodLabel,
          billing_status: 'unbilled',
          recurrence_template_id: templateId,
          latest_remark: 'Engagement created on FinSync board.',
        },
      });
      return res.status(201).json({ task: Array.isArray(inserted) ? inserted[0] : inserted });
    }

    if (action === 'request-time-otp' && req.method === 'POST') {
      if (!checkRateLimit(`time-otp:${actor.userId}`, 5, 10 * 60 * 1000)) {
        return res.status(429).json({ error: 'Too many OTP requests. Please wait a few minutes.' });
      }
      const clientTaskId = String(body.clientTaskId || '').trim();
      const requestedMinutes = Math.max(1, Math.round(Number(body.requestedMinutes || 0)));
      if (!clientTaskId) {
        return res.status(400).json({ error: 'clientTaskId required' });
      }

      const taskRows = await sbRest(cfg, `client_tasks?id=eq.${encodeURIComponent(clientTaskId)}&select=id,client_id,task_master_id&limit=1`);
      const tRow = Array.isArray(taskRows) ? taskRows[0] : null;
      if (!tRow) return res.status(404).json({ error: 'Task not found' });

      const [clRows, tmRows] = await Promise.all([
        sbRest(cfg, `clients?id=eq.${encodeURIComponent(tRow.client_id)}&select=name&limit=1`).catch(() => []),
        sbRest(cfg, `tasks_master?id=eq.${tRow.task_master_id}&select=name&limit=1`).catch(() => []),
      ]);
      const clientName = (Array.isArray(clRows) && clRows[0]?.name) || tRow.client_id;
      const taskName = (Array.isArray(tmRows) && tmRows[0]?.name) || 'Compliance Task';
      const employeeName = actor.employeeName || actor.email || 'Employee';

      const otp = String(crypto.randomInt(100000, 999999));
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

      await sbRest(cfg, 'otp_verifications', {
        method: 'POST',
        prefer: 'return=minimal',
        body: {
          purpose: 'manual_time_entry',
          target_id: clientTaskId,
          target_email: cfg.mailbox,
          otp_hash: hashOtp(otp),
          payload: {
            employeeName,
            employeeEmail: actor.email,
            clientName,
            taskName,
            requestedMinutes,
            activeOtp: otp,
          },
          expires_at: expiresAt,
          created_by: actor.userId,
        },
      });

      const emailRes = await sendOtpEmail(cfg, cfg.mailbox, otp, `${clientName} — ${taskName} (${requestedMinutes}m)`, 'Manual Time Entry Approval').catch(() => ({
        sent: false,
        deliveryMode: 'smtp_error',
      }));

      // Also push high-priority alert to CA Admin Panel
      await sbRest(cfg, 'admin_notifications', {
        method: 'POST',
        prefer: 'return=minimal',
        body: {
          kind: 'prior_notice',
          title: `Manual Time OTP Request: ${employeeName}`,
          message: `${clientName} — ${taskName} (${requestedMinutes} mins) • Active OTP: ${otp}`,
          client_id: tRow.client_id,
          client_name: clientName,
          is_new_client: false,
          event_date: new Date().toISOString().slice(0, 10),
          priority: 0,
          is_read: false,
          metadata: { clientTaskId, requestedMinutes, employeeName, activeOtp: otp },
        },
      }).catch(() => {});

      return res.status(200).json({
        ok: true,
        targetEmail: cfg.mailbox,
        expiresAt,
        deliveryMode: emailRes.deliveryMode || 'admin_panel',
      });
    }

    if (action === 'verify-time-otp' && req.method === 'POST') {
      const clientTaskId = String(body.clientTaskId || '').trim();
      const otp = String(body.otp || '').trim();
      if (!clientTaskId || !/^\d{6}$/.test(otp)) {
        return res.status(400).json({ error: 'Valid 6-digit OTP and clientTaskId required' });
      }
      const rows = await sbRest(
        cfg,
        `otp_verifications?purpose=eq.manual_time_entry&target_id=eq.${encodeURIComponent(clientTaskId)}&consumed_at=is.null&order=created_at.desc&limit=1`
      );
      const ch = Array.isArray(rows) ? rows[0] : null;
      if (!ch) return res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
      if (Number(ch.failed_attempts || 0) >= MAX_OTP_ATTEMPTS) {
        return res.status(429).json({ error: 'Challenge locked due to too many failed attempts. Request a new OTP.' });
      }
      if (new Date(ch.expires_at).getTime() < Date.now()) {
        return res.status(400).json({ error: 'OTP expired (10 min limit). Please request a new OTP.' });
      }
      if (!verifyOtp(otp, ch.otp_hash)) {
        return await handleFailedOtpAttempt(cfg, ch, res, 'Invalid 6-digit OTP');
      }

      await sbRest(cfg, `otp_verifications?id=eq.${ch.id}`, {
        method: 'PATCH',
        body: { consumed_at: new Date().toISOString() },
      });

      const approvalToken = signTimeApproval(cfg, clientTaskId, actor.userId, ch.id);
      return res.status(200).json({ ok: true, approved: true, approvalToken });
    }

    if (action === 'update-progress' && req.method === 'POST') {
      const clientTaskId = String(body.clientTaskId || '');
      const status = String(body.status || '');
      let mins = Number(body.timeSpentMinutes || 0);
      const remark = String(body.remark || '').trim();
      const entryType = body.entryType === 'MANUAL_OTP_VERIFIED' ? 'MANUAL_OTP_VERIFIED' : 'STOPWATCH';
      const otpApprovalToken = String(body.otpApprovalToken || '');

      if (!clientTaskId || !status || !Number.isFinite(mins) || mins <= 0 || !remark) {
        return res.status(400).json({ error: 'Status, positive time spent (mins), and remark are required' });
      }

      let approvedByOtp = false;
      if (entryType === 'MANUAL_OTP_VERIFIED') {
        if (!verifyTimeApproval(cfg, otpApprovalToken, clientTaskId, actor.userId)) {
          return res.status(403).json({ error: 'Verify CA OTP to save manual/next-day time.' });
        }
        approvedByOtp = true;
      } else {
        // Hard 8-hour (480 min) cap on Stopwatch entries
        mins = Math.min(480, Math.round(mins));
      }

      const task = await sbRpc(cfg, 'log_client_task_progress', {
        p_client_task_id: clientTaskId,
        p_user_id: actor.userId,
        p_status: status,
        p_time_spent_minutes: Math.round(mins),
        p_remark: remark,
        p_entry_type: entryType,
        p_approved_by_otp: approvedByOtp,
      });

      // Notify Admin/CA in real time when employee updates progress or escalates to CA Kiran Shinde Sir
      try {
        const isCaPending = status === 'Pending by CA Kiran Shinde Sir' || status === 'Pending for Approval';
        if (isCaPending || !actor.isAdmin) {
          const [clRow, tmRow] = await Promise.all([
            task?.client_id ? sbRest(cfg, `clients?id=eq.${encodeURIComponent(task.client_id)}&select=name&limit=1`).catch(() => []) : [],
            task?.task_master_id ? sbRest(cfg, `tasks_master?id=eq.${task.task_master_id}&select=name&limit=1`).catch(() => []) : [],
          ]);
          const clName = (Array.isArray(clRow) && clRow[0]?.name) || task?.client_id || 'Client';
          const tmName = (Array.isArray(tmRow) && tmRow[0]?.name) || 'Compliance Task';
          const who = actor.employeeName || actor.email || 'Employee';
          await sbRest(cfg, 'admin_notifications', {
            method: 'POST',
            prefer: 'return=minimal',
            body: {
              kind: isCaPending ? 'prior_notice' : 'system',
              title: isCaPending
                ? `CA Action Required: ${who} -> ${clName}`
                : `Work Update: ${who} -> ${clName}`,
              message: `${tmName} • Status: ${status} (+${Math.round(mins)}m) • Remark: ${remark}`,
              client_id: task?.client_id || null,
              client_name: clName,
              is_new_client: false,
              event_date: new Date().toISOString().slice(0, 10),
              priority: isCaPending ? 0 : 1,
              is_read: false,
              metadata: { clientTaskId, status, timeSpentMinutes: Math.round(mins), updatedBy: who },
            },
          });
        }
      } catch {
        // Non-blocking notification insert
      }

      return res.status(200).json({ task });
    }

    if (action === 'reassign' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can reassign tasks' });
      if (!isValidUuid(body.clientTaskId)) return res.status(400).json({ error: 'Valid clientTaskId UUID required' });
      const task = await sbRpc(cfg, 'reassign_client_task', {
        p_client_task_id: String(body.clientTaskId),
        p_new_assignee_id: body.newAssigneeId ? String(body.newAssigneeId) : null,
      });
      return res.status(200).json({ task });
    }

    if (action === 'subassign-add' && req.method === 'POST') {
      if (!actor.isAdmin) {
        return res.status(403).json({ error: 'Only Admin can split tasks' });
      }
      const clientTaskId = String(body.clientTaskId || '').trim();
      const title = String(body.title || '').trim();
      if (!clientTaskId || !title) {
        return res.status(400).json({ error: 'clientTaskId and title required' });
      }
      const inserted = await sbRest(cfg, 'task_subassignments', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          client_task_id: clientTaskId,
          title,
          assignee_id: body.assigneeId ? String(body.assigneeId) : null,
          status: ['Pending', 'In Process', 'Done'].includes(body.status) ? body.status : 'Pending',
          due_date: body.dueDate ? String(body.dueDate) : null,
          time_spent_minutes: Math.max(0, Math.round(Number(body.timeSpentMinutes || 0))),
          remark: body.remark ? String(body.remark).trim() : null,
        },
      });
      return res.status(200).json({ subassignment: Array.isArray(inserted) ? inserted[0] : inserted });
    }

    if (action === 'subassign-update' && req.method === 'POST') {
      const subassignmentId = String(body.subassignmentId || '').trim();
      if (!subassignmentId) return res.status(400).json({ error: 'subassignmentId required' });
      const patch = {};
      if (actor.isAdmin) {
        if (body.title !== undefined && String(body.title).trim()) patch.title = String(body.title).trim();
        if (body.assigneeId !== undefined) patch.assignee_id = body.assigneeId ? String(body.assigneeId) : null;
        if (body.dueDate !== undefined) patch.due_date = body.dueDate ? String(body.dueDate) : null;
      } else {
        const rows = await sbRest(cfg, `task_subassignments?id=eq.${encodeURIComponent(subassignmentId)}&select=id,assignee_id&limit=1`);
        const existing = Array.isArray(rows) ? rows[0] : null;
        if (!existing || (actor.employeeId && existing.assignee_id !== actor.employeeId)) {
          return res.status(403).json({ error: 'Employees can only update their own assigned split parts' });
        }
      }
      if (body.status !== undefined && ['Pending', 'In Process', 'Done'].includes(body.status)) patch.status = body.status;
      if (body.timeSpentMinutes !== undefined) patch.time_spent_minutes = Math.max(0, Math.round(Number(body.timeSpentMinutes || 0)));
      if (body.remark !== undefined) patch.remark = body.remark ? String(body.remark).trim() : null;
      const updated = await sbRest(cfg, `task_subassignments?id=eq.${encodeURIComponent(subassignmentId)}`, {
        method: 'PATCH',
        prefer: 'return=representation',
        body: patch,
      });
      return res.status(200).json({ subassignment: Array.isArray(updated) ? updated[0] : updated });
    }

    if (action === 'subassign-delete' && req.method === 'POST') {
      if (!actor.isAdmin) {
        return res.status(403).json({ error: 'Only Admin can delete split task parts' });
      }
      const subassignmentId = String(body.subassignmentId || '').trim();
      if (!subassignmentId) return res.status(400).json({ error: 'subassignmentId required' });
      await sbRest(cfg, `task_subassignments?id=eq.${encodeURIComponent(subassignmentId)}`, {
        method: 'DELETE',
      });
      return res.status(200).json({ ok: true });
    }

    if (action === 'notification-read' && req.method === 'POST') {
      if (actor.isAdmin) {
        if (body.all) {
          await sbRest(cfg, 'admin_notifications?is_read=eq.false', {
            method: 'PATCH',
            body: { is_read: true },
          });
        } else if (body.notificationId) {
          if (!isValidUuid(body.notificationId)) return res.status(400).json({ error: 'Valid notificationId UUID required' });
          await sbRest(cfg, `admin_notifications?id=eq.${encodeURIComponent(String(body.notificationId))}`, {
            method: 'PATCH',
            body: { is_read: true },
          });
        }
        return res.status(200).json({ ok: true });
      }
      // Employees may only mark notifications explicitly addressed to their own employeeId or userId.
      const ownFilter = actor.employeeId
        ? `or=(recipient_employee_id.eq.${encodeURIComponent(actor.employeeId)},recipient_user_id.eq.${encodeURIComponent(actor.userId)})`
        : `recipient_user_id=eq.${encodeURIComponent(actor.userId)}`;
      if (body.all) {
        await sbRest(cfg, `admin_notifications?is_read=eq.false&${ownFilter}`, {
          method: 'PATCH',
          body: { is_read: true },
        });
        return res.status(200).json({ ok: true });
      }
      if (!isValidUuid(body.notificationId)) {
        return res.status(400).json({ error: 'Valid notificationId UUID required' });
      }
      const existing = await sbRest(cfg, `admin_notifications?select=id,recipient_employee_id,recipient_user_id&id=eq.${encodeURIComponent(String(body.notificationId))}&limit=1`);
      const notif = existing?.[0];
      if (!notif) return res.status(404).json({ error: 'Notification not found' });
      const ownsIt =
        (actor.employeeId && String(notif.recipient_employee_id || '') === String(actor.employeeId)) ||
        (actor.userId && String(notif.recipient_user_id || '') === String(actor.userId));
      if (!ownsIt) {
        return res.status(403).json({ error: 'You can only mark your own notifications as read' });
      }
      await sbRest(cfg, `admin_notifications?id=eq.${encodeURIComponent(String(body.notificationId))}`, {
        method: 'PATCH',
        body: { is_read: true },
      });
      return res.status(200).json({ ok: true });
    }

    if (action === 'notification-create' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can create notifications' });
      const title = String(body.title || '').trim();
      const message = String(body.message || '').trim() || title;
      const eventDate = String(body.eventDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
      if (!title) return res.status(400).json({ error: 'title required' });
      const inserted = await sbRest(cfg, 'admin_notifications', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          kind: body.kind || 'prior_notice',
          title,
          message,
          client_name: body.clientName || null,
          is_new_client: false,
          event_date: eventDate,
          priority: Number(body.priority || 1),
          is_read: false,
        },
      });
      return res.status(200).json({ notification: Array.isArray(inserted) ? inserted[0] : inserted });
    }

    if (action === 'save-billing-entity' && req.method === 'POST') {
      if (!actor.isAdmin) {
        return res.status(403).json({ error: 'Only Admin can edit Billing & Firm Settings' });
      }
      const id = String(body.id || '').trim();
      if (!id) return res.status(400).json({ error: 'Billing entity id required' });
      const patch = {
        name: String(body.name || '').trim(),
        prefix: String(body.prefix || 'KKS').trim().toUpperCase(),
        gst_enabled: Boolean(body.gst_enabled),
        gstin: body.gstin ? String(body.gstin).trim().toUpperCase() : null,
        state_code: String(body.state_code || '27').trim(),
        upi_id: body.upi_id ? String(body.upi_id).trim() : null,
        logo_url: body.logo_url ? String(body.logo_url).trim() : null,
        bank_details: {
          bank_name: String(body.bank_name || '').trim(),
          account_name: String(body.account_name || '').trim(),
          account_number: String(body.account_number || '').trim(),
          ifsc: String(body.ifsc || '').trim().toUpperCase(),
          branch: String(body.branch || '').trim(),
          bank_email: String(body.bank_email || '').trim(),
          statement_email: String(body.statement_email || '').trim(),
        },
        updated_at: new Date().toISOString(),
      };
      const updated = await sbRest(cfg, `billing_entities?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        prefer: 'return=representation',
        body: patch,
      });
      return res.status(200).json({ entity: Array.isArray(updated) ? updated[0] : updated });
    }

    if (action === 'client-doc-save' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can save client vault documents' });
      const clientId = String(body.clientId || '').trim();
      const title = String(body.title || '').trim();
      const fileName = String(body.fileName || '').trim();
      if (!clientId || !title || !fileName) {
        return res.status(400).json({ error: 'clientId, title, and fileName required' });
      }
      const clients = await sbRest(cfg, `clients?select=id,name,phone&id=eq.${encodeURIComponent(clientId)}&limit=1`);
      const client = clients?.[0];
      if (!client) return res.status(404).json({ error: 'Client not found' });
      const inserted = await sbRest(cfg, 'client_documents', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          client_id: client.id,
          client_name: client.name,
          client_phone: client.phone || null,
          fy_code: String(body.fyCode || getIndianFyCode()).trim(),
          category: String(body.category || 'General').trim(),
          title,
          file_name: fileName,
          folder_type: ['Final_Shareable', 'Raw_Client_Docs', 'Working_Files'].includes(body.folderType)
            ? body.folderType
            : 'Final_Shareable',
          storage_provider: ['onedrive', 'supabase', 'external'].includes(body.storageProvider)
            ? body.storageProvider
            : (body.externalUrl ? 'external' : 'onedrive'),
          drive_path: body.drivePath ? String(body.drivePath).trim() : null,
          external_url: body.externalUrl ? String(body.externalUrl).trim() : null,
          uploaded_by: actor.employeeId || null,
        },
      });
      return res.status(201).json({ document: Array.isArray(inserted) ? inserted[0] : inserted });
    }

    if (action === 'client-doc-delete' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can delete vault documents' });
      const id = String(body.id || '').trim();
      if (!id) return res.status(400).json({ error: 'Document id required' });
      await sbRest(cfg, `client_documents?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      return res.status(200).json({ ok: true });
    }

    if (action === 'save-staff-password' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can manage staff passwords' });
      const employeeId = String(body.employeeId || '').trim();
      const newPassword = String(body.password || '').trim();
      if (!employeeId || newPassword.length < 8) {
        return res.status(400).json({ error: 'employeeId and password (min 8 chars) required' });
      }
      const rows = await sbRest(cfg, `employees?select=id,auth_user_id,work_email&id=eq.${encodeURIComponent(employeeId)}&limit=1`);
      const emp = rows?.[0];
      if (!emp) return res.status(404).json({ error: 'Employee not found' });
      if (!emp.auth_user_id) {
        return res.status(400).json({ error: 'This employee does not have a linked Supabase Auth login yet. Create their login first.' });
      }

      const authRes = await fetch(`${cfg.url}/auth/v1/admin/users/${encodeURIComponent(emp.auth_user_id)}`, {
        method: 'PUT',
        headers: {
          apikey: cfg.serviceKey,
          Authorization: `Bearer ${cfg.serviceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password: newPassword }),
      });
      if (!authRes.ok) {
        const authErr = await authRes.json().catch(() => ({}));
        return res.status(authRes.status).json({ error: authErr.msg || authErr.message || 'Failed to update Supabase Auth password' });
      }

      return res.status(200).json({ ok: true, authUpdated: true });
    }

    if (action === 'training-video-save' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can manage training videos' });
      const title = String(body.title || '').trim();
      const youtubeUrl = String(body.youtubeUrl || '').trim();
      const youtubeId = extractYoutubeId(youtubeUrl);
      if (!title || !youtubeId) {
        return res.status(400).json({ error: 'Valid title and YouTube URL/ID required' });
      }
      const inserted = await sbRest(cfg, 'training_videos', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          title,
          category: String(body.category || 'General').trim(),
          youtube_url: youtubeUrl,
          youtube_id: youtubeId,
          description: String(body.description || '').trim() || null,
          sort_order: Number(body.sortOrder || 1),
          is_active: true,
        },
      });
      return res.status(201).json({ video: Array.isArray(inserted) ? inserted[0] : inserted });
    }

    if (action === 'training-video-delete' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can delete training videos' });
      const id = String(body.id || '').trim();
      if (!id) return res.status(400).json({ error: 'Video id required' });
      await sbRest(cfg, `training_videos?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      return res.status(200).json({ ok: true });
    }

    if (action === 'office-reminder-save' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can manage office reminders' });
      const title = String(body.title || '').trim();
      const nextDueDate = String(body.nextDueDate || '').trim();
      if (!title || !nextDueDate) {
        return res.status(400).json({ error: 'title and nextDueDate required' });
      }
      const inserted = await sbRest(cfg, 'office_reminders', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          title,
          category: String(body.category || 'Office Maintenance').trim(),
          frequency: ['Monthly', 'Quarterly', 'Half-Yearly', 'Yearly', 'One-Time'].includes(body.frequency)
            ? body.frequency
            : 'Monthly',
          next_due_date: nextDueDate,
          remind_days_before: Math.max(0, Number(body.remindDaysBefore ?? 3)),
          notes: String(body.notes || '').trim() || null,
          is_active: true,
        },
      });
      return res.status(201).json({ reminder: Array.isArray(inserted) ? inserted[0] : inserted });
    }

    if (action === 'office-reminder-complete' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can update office reminders' });
      const id = String(body.id || '').trim();
      if (!id) return res.status(400).json({ error: 'Reminder id required' });
      const rows = await sbRest(cfg, `office_reminders?select=*&id=eq.${encodeURIComponent(id)}&limit=1`);
      const rem = rows?.[0];
      if (!rem) return res.status(404).json({ error: 'Reminder not found' });
      const patch =
        rem.frequency === 'One-Time'
          ? { is_active: false, last_completed_at: new Date().toISOString() }
          : { next_due_date: advanceReminderDate(rem.next_due_date, rem.frequency), last_completed_at: new Date().toISOString() };
      const updated = await sbRest(cfg, `office_reminders?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        prefer: 'return=representation',
        body: patch,
      });
      return res.status(200).json({ reminder: Array.isArray(updated) ? updated[0] : updated });
    }

    if (action === 'office-reminder-delete' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can delete office reminders' });
      const id = String(body.id || '').trim();
      if (!id) return res.status(400).json({ error: 'Reminder id required' });
      await sbRest(cfg, `office_reminders?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      return res.status(200).json({ ok: true });
    }

    if (action === 'attendance-checkin' && req.method === 'POST') {
      const empId = actor.isAdmin && body.employeeId ? String(body.employeeId) : actor.employeeId;
      if (!empId) return res.status(400).json({ error: 'Employee profile not linked' });
      const workDate = String(body.workDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const attendanceType = ['OFFICE', 'HALF_DAY', 'LEAVE'].includes(body.attendanceType) ? body.attendanceType : 'OFFICE';
      const totalMinutes = Math.max(0, Number(body.totalMinutes || 0));
      const overtimeMinutes = Math.max(0, Number(body.overtimeMinutes || 0));
      const existing = await sbRest(
        cfg,
        `employee_attendance?select=id&employee_id=eq.${encodeURIComponent(empId)}&work_date=eq.${encodeURIComponent(workDate)}&attendance_type=eq.${attendanceType}&limit=1`
      ).catch(() => []);
      if (existing?.[0]) {
        const updated = await sbRest(cfg, `employee_attendance?id=eq.${encodeURIComponent(existing[0].id)}`, {
          method: 'PATCH',
          prefer: 'return=representation',
          body: {
            total_minutes: totalMinutes,
            overtime_minutes: overtimeMinutes,
            check_out_at: body.checkOut ? new Date().toISOString() : undefined,
            notes: body.notes ? String(body.notes).trim() : undefined,
          },
        });
        return res.status(200).json({ attendance: updated?.[0] || updated });
      }
      const inserted = await sbRest(cfg, 'employee_attendance', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          employee_id: empId,
          work_date: workDate,
          attendance_type: attendanceType,
          otp_verified: false,
          total_minutes: totalMinutes,
          overtime_minutes: overtimeMinutes,
          notes: body.notes ? String(body.notes).trim() : null,
        },
      });
      return res.status(201).json({ attendance: Array.isArray(inserted) ? inserted[0] : inserted });
    }

    if (action === 'bank-audit-request-otp' && req.method === 'POST') {
      if (!checkRateLimit(`bank-otp:${actor.userId}`, 5, 10 * 60 * 1000)) {
        return res.status(429).json({ error: 'Too many OTP requests. Please wait a few minutes.' });
      }
      const empId = actor.employeeId;
      if (!empId) return res.status(400).json({ error: 'Employee profile required' });
      const bankOrClientName = String(body.bankOrClientName || '').trim();
      if (!bankOrClientName) return res.status(400).json({ error: 'Bank / Audit Branch name required' });
      const otp = String(crypto.randomInt(100000, 999999));
      const otpHash = hashOtp(otp);
      const expiresAtIso = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      const inserted = await sbRest(cfg, 'otp_verifications', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          purpose: 'bank_audit_checkin',
          target_id: String(empId),
          target_email: cfg.mailbox,
          otp_hash: otpHash,
          expires_at: expiresAtIso,
          created_by: actor.userId,
          payload: {
            otp_code: otp,
            employee_id: empId,
            employee_name: actor.employeeName || actor.email,
            task_name: `Bank Audit: ${bankOrClientName}`,
            requested_minutes: 0,
            bank_or_client_name: bankOrClientName,
            notes: String(body.notes || '').trim(),
          },
        },
      });
      const ch = Array.isArray(inserted) ? inserted[0] : inserted;
      await sendOtpEmail(cfg, cfg.mailbox, otp, bankOrClientName, `Bank Audit Check-In (${actor.employeeName || actor.email})`).catch(() => null);
      await sbRest(cfg, 'admin_notifications', {
        method: 'POST',
        prefer: 'return=minimal',
        body: {
          kind: 'system',
          title: `Bank Audit OTP: ${actor.employeeName || actor.email}`,
          message: `OTP ${otp} for Bank Audit check-in at ${bankOrClientName}`,
          event_date: new Date().toISOString().slice(0, 10),
          priority: 1,
          is_read: false,
        },
      }).catch(() => null);
      return res.status(200).json({ ok: true, challengeId: ch.id, targetEmail: cfg.mailbox });
    }

    if (action === 'bank-audit-verify-otp' && req.method === 'POST') {
      const empId = actor.employeeId;
      if (!empId) return res.status(400).json({ error: 'Employee profile required' });
      const { challengeId, otpCode, bankOrClientName, notes } = body;
      if (!isValidUuid(challengeId)) {
        return res.status(400).json({ error: 'Valid challengeId UUID required' });
      }
      const rows = await sbRest(cfg, `otp_verifications?select=*&id=eq.${encodeURIComponent(challengeId)}&limit=1`);
      const ch = rows?.[0];
      if (!ch || ch.purpose !== 'bank_audit_checkin' || ch.target_id !== String(empId)) {
        return res.status(400).json({ error: 'Invalid Bank Audit OTP challenge' });
      }
      if (Number(ch.failed_attempts || 0) >= MAX_OTP_ATTEMPTS) {
        return res.status(429).json({ error: 'Challenge locked due to too many failed attempts. Request a new OTP.' });
      }
      if (ch.consumed_at || new Date(ch.expires_at).getTime() < Date.now()) {
        return res.status(400).json({ error: 'OTP expired or already used' });
      }
      if (!verifyOtp(String(otpCode || '').trim(), ch.otp_hash)) {
        return await handleFailedOtpAttempt(cfg, ch, res, 'Incorrect 6-digit CA OTP');
      }
      await sbRest(cfg, `otp_verifications?id=eq.${encodeURIComponent(ch.id)}`, {
        method: 'PATCH',
        body: { consumed_at: new Date().toISOString() },
      });
      const workDate = new Date().toISOString().slice(0, 10);
      const inserted = await sbRest(cfg, 'employee_attendance', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          employee_id: empId,
          work_date: workDate,
          attendance_type: 'BANK_AUDIT',
          bank_or_client_name: String(bankOrClientName || ch.payload?.bank_or_client_name || 'Bank Audit').trim(),
          otp_verified: true,
          otp_id: ch.id,
          notes: String(notes || ch.payload?.notes || '').trim() || null,
        },
      });
      return res.status(200).json({ ok: true, attendance: Array.isArray(inserted) ? inserted[0] : inserted });
    }

    if (action === 'hr-save-employee-config' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can edit salary config' });
      const employeeId = String(body.employeeId || '').trim();
      if (!employeeId) return res.status(400).json({ error: 'employeeId required' });
      const updated = await sbRest(cfg, `employees?id=eq.${encodeURIComponent(employeeId)}`, {
        method: 'PATCH',
        prefer: 'return=representation',
        body: {
          base_salary: Math.max(0, Number(body.baseSalary || 0)),
          standard_daily_hours: Math.max(1, Number(body.standardDailyHours || 8)),
          overtime_rate_per_hour: Math.max(0, Number(body.overtimeRatePerHour || 0)),
        },
      });
      return res.status(200).json({ employee: Array.isArray(updated) ? updated[0] : updated });
    }

    if (action === 'hr-save-monthly-review' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can rate and publish salary slips' });
      const employeeId = String(body.employeeId || '').trim();
      const monthKey = String(body.monthKey || '').trim();
      if (!employeeId || !/^\d{4}-\d{2}$/.test(monthKey)) {
        return res.status(400).json({ error: 'Valid employeeId and monthKey (YYYY-MM) required' });
      }
      const baseSalary = Math.max(0, Number(body.baseSalary || 0));
      const overtimePay = Math.max(0, Number(body.overtimePay || 0));
      const incentiveAmount = Math.max(0, Number(body.incentiveAmount || 0));
      const deductions = Math.max(0, Number(body.deductions || 0));
      const netSalary = Math.max(0, baseSalary + overtimePay + incentiveAmount - deductions);
      const slipStatus = body.slipStatus === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT';

      const payload = {
        employee_id: employeeId,
        month_key: monthKey,
        rating_stars: Math.min(5, Math.max(0, Number(body.ratingStars || 0))),
        rating_remark: String(body.ratingRemark || '').trim() || null,
        total_hours: Number(body.totalHours || 0),
        overtime_hours: Number(body.overtimeHours || 0),
        attendance_days: Number(body.attendanceDays || 0),
        bank_audit_days: Number(body.bankAuditDays || 0),
        tasks_completed: Number(body.tasksCompleted || 0),
        avg_completion_minutes: Number(body.avgCompletionMinutes || 0),
        base_salary: baseSalary,
        overtime_pay: overtimePay,
        incentive_amount: incentiveAmount,
        deductions,
        net_salary: netSalary,
        slip_status: slipStatus,
        rated_by: actor.userId,
        published_at: slipStatus === 'PUBLISHED' ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      };

      const existing = await sbRest(
        cfg,
        `employee_monthly_reviews?select=id&employee_id=eq.${encodeURIComponent(employeeId)}&month_key=eq.${encodeURIComponent(monthKey)}&limit=1`
      ).catch(() => []);
      if (existing?.[0]) {
        const updated = await sbRest(cfg, `employee_monthly_reviews?id=eq.${encodeURIComponent(existing[0].id)}`, {
          method: 'PATCH',
          prefer: 'return=representation',
          body: payload,
        });
        return res.status(200).json({ review: Array.isArray(updated) ? updated[0] : updated });
      }
      const inserted = await sbRest(cfg, 'employee_monthly_reviews', {
        method: 'POST',
        prefer: 'return=representation',
        body: payload,
      });
      return res.status(201).json({ review: Array.isArray(inserted) ? inserted[0] : inserted });
    }

    if (action === 'sync-upcoming-due-alerts' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can sync due alerts' });
      const todayIso = new Date().toISOString().slice(0, 10);
      const todayMs = new Date(`${todayIso}T00:00:00Z`).getTime();
      const [tasks, masters, clients, existingNotifs] = await Promise.all([
        sbRest(cfg, 'client_tasks?select=id,client_id,task_master_id,due_date,status&status=neq.Completed'),
        sbRest(cfg, 'tasks_master?select=id,name'),
        sbRest(cfg, 'clients?select=id,name'),
        sbRest(cfg, `admin_notifications?select=id,title,event_date&kind=eq.task_due&event_date=eq.${todayIso}`).catch(() => []),
      ]);
      const mMap = new Map((masters || []).map((m) => [m.id, m.name]));
      const cMap = new Map((clients || []).map((c) => [c.id, c.name]));
      const existingTitles = new Set((existingNotifs || []).map((n) => n.title));
      let created = 0;

      const toInsert = [];

      for (const t of tasks || []) {
        if (!t.due_date) continue;
        const daysLeft = Math.round((new Date(`${String(t.due_date).slice(0, 10)}T00:00:00Z`).getTime() - todayMs) / 86400000);
        if (daysLeft > 7) continue;
        const cName = cMap.get(t.client_id) || 'Client';
        const tName = mMap.get(t.task_master_id) || 'Task';
        const title = `${daysLeft < 0 ? 'OVERDUE' : daysLeft === 0 ? 'DUE TODAY' : `Due in ${daysLeft}d`}: ${tName} — ${cName}`;
        if (existingTitles.has(title)) continue;
        existingTitles.add(title);
        toInsert.push({
          kind: 'task_due',
          title,
          message: `Due date: ${t.due_date} (${t.status})`,
          client_id: t.client_id,
          client_name: cName,
          event_date: String(t.due_date).slice(0, 10),
          priority: daysLeft <= 1 ? 1 : 2,
          is_read: false,
        });
        created += 1;
      }
      if (toInsert.length) {
        await sbBatchInsert(cfg, 'admin_notifications', toInsert, 50);
      }
      return res.status(200).json({ ok: true, created, batched: true });
    }

    if (action === 'portal-presence' && req.method === 'POST') {
      const empId = actor.employeeId;
      if (!empId) return res.status(200).json({ ok: true, skipped: 'no_employee_profile' });
      const ev = String(body.event || 'PING').toUpperCase();
      const nowIso = new Date().toISOString();
      if (ev === 'LOGIN') {
        const punch = await recordAttendancePunch(cfg, {
          employeeId: empId,
          direction: 'IN',
          source: 'PORTAL_LOGIN',
          deviceName: 'FinSync Web Portal',
          punchedAtIso: nowIso,
        });
        return res.status(200).json({ ok: true, punch });
      }
      if (ev === 'LOGOUT') {
        const punch = await recordAttendancePunch(cfg, {
          employeeId: empId,
          direction: 'OUT',
          source: 'PORTAL_LOGOUT',
          deviceName: 'FinSync Web Portal',
          punchedAtIso: nowIso,
        });
        return res.status(200).json({ ok: true, punch });
      }
      await sbRest(cfg, `employees?id=eq.${encodeURIComponent(empId)}`, {
        method: 'PATCH',
        body: { is_online: true, last_seen_at: nowIso },
      });
      return res.status(200).json({ ok: true });
    }

    if (action === 'biometric-map-employee' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can map Biometric IDs' });
      const employeeId = String(body.employeeId || '').trim();
      const biometricUserId = String(body.biometricUserId || '').trim() || null;
      if (!employeeId) return res.status(400).json({ error: 'employeeId required' });
      const updated = await sbRest(cfg, `employees?id=eq.${encodeURIComponent(employeeId)}`, {
        method: 'PATCH',
        prefer: 'return=representation',
        body: { biometric_user_id: biometricUserId },
      });
      return res.status(200).json({ employee: Array.isArray(updated) ? updated[0] : updated });
    }

    if (action === 'send-invoice-email' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can send invoice emails' });
      if (!checkRateLimit(`inv-email:${actor.userId}`, 20, 10 * 60 * 1000)) {
        return res.status(429).json({ error: 'Email rate limit reached. Please wait a few minutes.' });
      }
      const toEmail = String(body.email || '').trim();
      if (!isValidEmail(toEmail)) return res.status(400).json({ error: 'Valid recipient email required' });
      const clientName = String(body.clientName || 'Valued Client').trim();
      const invoiceNumber = String(body.invoiceNumber || 'Invoice').trim();
      const total = Number(body.total || 0).toFixed(2);
      const service = String(body.service || 'Professional CA Services').trim();
      const payUrl = String(body.payUrl || '').trim();
      const entityName = String(body.billingEntityName || 'Kiran K. Shinde & Co.').trim();

      const subject = `Invoice ${invoiceNumber} — ₹${total} | ${entityName}`;
      const plainText = `Dear ${clientName},\n\nPlease find your invoice details from ${entityName}:\nInvoice #: ${invoiceNumber}\nService: ${service}\nTotal Amount: ₹${total}\nPay Online: ${payUrl}\n\nThank you,\n${entityName}`;
      const mailtoUrl = `mailto:${encodeURIComponent(toEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(plainText)}`;

      const smtpPass = process.env.SMTP_PASS || '';
      const smtpUser = process.env.SMTP_USER || cfg.mailbox;
      const smtpHost = process.env.SMTP_HOST || 'smtp.zoho.in';
      const smtpPort = Number(process.env.SMTP_PORT || 465);
      const smtpSecure = String(process.env.SMTP_SECURE || 'true') === 'true';
      const smtpFrom = process.env.SMTP_FROM || `"${entityName}" <${cfg.mailbox}>`;

      if (!toEmail || !nodemailer || !smtpPass || smtpPass.includes('your_zoho_app_password')) {
        return res.status(200).json({ ok: true, deliveryMode: 'mailto_fallback', mailtoUrl });
      }

      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({
        from: smtpFrom,
        to: toEmail,
        subject,
        text: plainText,
        html: `<div style="font-family:sans-serif;padding:20px;border:1px solid #e2e8f0;border-radius:10px;max-width:560px">
          <h2 style="margin:0 0 8px;color:#0f172a">${entityName}</h2>
          <p>Dear <strong>${clientName}</strong>,</p>
          <p>Your invoice has been generated:</p>
          <table style="width:100%;border-collapse:collapse;margin:12px 0">
            <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0">Invoice #</td><td style="padding:6px;border-bottom:1px solid #e2e8f0"><strong>${invoiceNumber}</strong></td></tr>
            <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0">Services</td><td style="padding:6px;border-bottom:1px solid #e2e8f0">${service}</td></tr>
            <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0">Total Payable</td><td style="padding:6px;border-bottom:1px solid #e2e8f0"><strong style="color:#059669;font-size:18px">₹ ${total}</strong></td></tr>
          </table>
          ${payUrl ? `<p><a href="${payUrl}" style="display:inline-block;background:#0f172a;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">View &amp; Pay Invoice</a></p>` : ''}
        </div>`,
      });
      return res.status(200).json({ ok: true, deliveryMode: 'smtp', sentTo: toEmail });
    }

    if (action === 'bulk-import-excel' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can bulk import clients' });
      const rows = Array.isArray(body.rows) ? body.rows.slice(0, 200) : [];
      if (!rows.length) return res.status(400).json({ error: 'No rows provided for import' });
      const existingClients = await sbRest(cfg, 'clients?select=id,name,phone').catch(() => []);
      const byName = new Map((existingClients || []).map((c) => [String(c.name || '').trim().toLowerCase(), c]));
      let createdClients = 0;
      let skipped = 0;

      const newClients = [];

      for (const r of rows) {
        const name = String(r.clientName || r.name || r.Client || r.Name || '').trim();
        if (!name || byName.has(name.toLowerCase())) {
          skipped += 1;
          continue;
        }
        const newId = `xls-${Date.now()}-${createdClients}-${Math.floor(Math.random() * 1000)}`;
        const clientRow = {
          id: newId,
          name,
          entity: String(r.entity || 'Excel Import').trim(),
          phone: r.phone ? String(r.phone).trim() : null,
          email: r.email ? String(r.email).trim() : null,
          gstin: r.gstin ? String(r.gstin).trim().toUpperCase() : null,
          state_code: '27',
          status: 'Active',
          is_active: true,
        };
        newClients.push(clientRow);
        byName.set(name.toLowerCase(), clientRow);
        createdClients += 1;
      }
      if (newClients.length) {
        await sbBatchInsert(cfg, 'clients', newClients, 50);
      }
      return res.status(200).json({ ok: true, createdClients, skipped, totalReceived: rows.length, batched: true });
    }

    if (action === 'sop' && req.method === 'PATCH') {
      if (!actor.isAdmin) {
        return res.status(403).json({ error: 'Only Admin can edit Process SOP steps' });
      }
      const taskMasterId = Number(body.taskMasterId);
      if (!taskMasterId || !Array.isArray(body.sopSteps)) {
        return res.status(400).json({ error: 'taskMasterId and sopSteps array required' });
      }
      const normalized = body.sopSteps
        .map((s, idx) => ({ order: idx + 1, step: String(s.step || '').trim() }))
        .filter((s) => s.step);
      const updated = await sbRest(cfg, `tasks_master?id=eq.${taskMasterId}`, {
        method: 'PATCH',
        prefer: 'return=representation',
        body: { sop_steps: normalized },
      });
      return res.status(200).json({ taskMaster: Array.isArray(updated) ? updated[0] : updated });
    }

    if (action === 'followup' && req.method === 'POST') {
      const clientTaskId = String(body.clientTaskId || '');
      const dueDate = String(body.dueDate || '');
      if (!clientTaskId || !dueDate) {
        return res.status(400).json({ error: 'clientTaskId and dueDate required' });
      }
      const rows = await sbRest(
        cfg,
        `client_tasks?select=id,client_id,task_master_id,latest_remark&id=eq.${encodeURIComponent(clientTaskId)}&limit=1`
      );
      const row = Array.isArray(rows) ? rows[0] : null;
      if (!row) return res.status(404).json({ error: 'Task not found' });

      const [clients, masters] = await Promise.all([
        sbRest(cfg, `clients?select=name&id=eq.${encodeURIComponent(row.client_id)}&limit=1`),
        sbRest(cfg, `tasks_master?select=name&id=eq.${row.task_master_id}&limit=1`),
      ]);
      const clientName = clients?.[0]?.name || row.client_id;
      const taskTitle = masters?.[0]?.name || `Task #${row.task_master_id}`;
      const cal = buildCalendarSyncPayload(taskTitle, clientName, dueDate, row.latest_remark);

      await sbRest(cfg, `client_tasks?id=eq.${encodeURIComponent(clientTaskId)}`, {
        method: 'PATCH',
        body: { due_date: dueDate, gcal_event_id: cal.eventId },
      });
      return res.status(200).json(cal);
    }

    if (action === 'disable-employee' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can disable staff' });
      const { exitedEmployeeId, replacementEmployeeId, exitDate } = body;
      if (!exitedEmployeeId || !replacementEmployeeId || exitedEmployeeId === replacementEmployeeId) {
        return res.status(400).json({ error: 'Valid exited and different replacement employee IDs required' });
      }
      const resData = await sbRpc(cfg, 'disable_employee_and_reassign', {
        p_exited_employee_id: String(exitedEmployeeId),
        p_replacement_employee_id: String(replacementEmployeeId),
        p_exit_date: String(exitDate || new Date().toISOString().slice(0, 10)),
      });
      return res.status(200).json(resData);
    }

    if (action === 'create-invoice' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can issue invoices' });
      const idempotencyKey = getIdempotencyKey(req, body);
      if (idempotencyKey) {
        const dup = await sbRest(cfg, `invoices?select=*&id=eq.${encodeURIComponent(`INV-IDEMP-${idempotencyKey}`)}&limit=1`).catch(() => []);
        if (Array.isArray(dup) && dup[0]) {
          return res.status(200).json({ invoice: dup[0], idempotentReplay: true });
        }
      }
      const { invoiceType, billingEntityId, clientId, lineItems, gstMode, dueDate, convertFromProformaId, pushToTally } = body;
      if (!invoiceType || !billingEntityId || !clientId || !Array.isArray(lineItems) || !lineItems.length) {
        return res.status(400).json({ error: 'invoiceType, billingEntityId, clientId, and lineItems are required' });
      }
      const [entities, clients] = await Promise.all([
        sbRest(cfg, `billing_entities?select=*&id=eq.${encodeURIComponent(billingEntityId)}&limit=1`),
        sbRest(cfg, `clients?select=*&id=eq.${encodeURIComponent(clientId)}&limit=1`),
      ]);
      const entity = entities?.[0];
      const client = clients?.[0];
      if (!entity || !client) return res.status(404).json({ error: 'Billing entity or client not found' });

      const totals = computeInvoiceTotals(lineItems, entity, gstMode || 'cgst_sgst');
      const fyCode = getIndianFyCode();
      const invoiceNumber = await sbRpc(cfg, 'next_invoice_number', {
        p_billing_entity_id: entity.id,
        p_invoice_type: invoiceType,
        p_fy_code: fyCode,
      });

      const taskIds = lineItems.map((i) => i.client_task_id).filter(Boolean);
      const serviceSummary = lineItems.map((i) => `${i.description} (SAC ${i.hsn_sac || '998232'})`).join('; ');

      const inserted = await sbRest(cfg, 'invoices', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          id: invoiceNumber,
          invoice_number: invoiceNumber,
          invoice_type: invoiceType,
          billing_entity_id: entity.id,
          client_id: client.id,
          client_name: client.name,
          service: serviceSummary,
          amount: totals.total,
          status: invoiceType === 'proforma' ? 'Proforma' : 'Pending',
          due_date: dueDate || new Date().toISOString().slice(0, 10),
          task_ids: taskIds,
          line_items: lineItems,
          gst_mode: totals.gstMode,
          subtotal: totals.subtotal,
          cgst: totals.cgst,
          sgst: totals.sgst,
          igst: totals.igst,
          total: totals.total,
          settlement_status: 'unpaid',
          parent_proforma_id: convertFromProformaId || null,
        },
      });

      if (taskIds.length > 0) {
        const encodedIds = taskIds.map((id) => encodeURIComponent(String(id))).join(',');
        await sbRest(cfg, `client_tasks?id=in.(${encodedIds})`, {
          method: 'PATCH',
          body: { billing_status: invoiceType === 'final' ? 'billed' : 'proforma' },
        });
      }

      if (convertFromProformaId) {
        await sbRest(cfg, `invoices?id=eq.${encodeURIComponent(convertFromProformaId)}`, {
          method: 'PATCH',
          body: { status: 'Converted to Final' },
        });
      }

      if (invoiceType === 'final' && pushToTally) {
        await sbRest(cfg, 'tally_sync_queue', {
          method: 'POST',
          body: {
            source_type: 'invoice',
            source_id: invoiceNumber,
            client_name: client.name,
            voucher_type: 'Sales',
            amount: totals.total,
            date: new Date().toISOString().slice(0, 10),
            narration: `${entity.name}: ${serviceSummary}`,
            sales_ledger: 'Professional Fees Account',
            party_ledger: client.name,
            status: 'PENDING',
          },
        });
      }

      return res.status(201).json({ invoice: Array.isArray(inserted) ? inserted[0] : inserted });
    }

    if (action === 'otp-request' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can verify settlements' });
      if (!checkRateLimit(`settle-otp:${actor.userId}`, 5, 10 * 60 * 1000)) {
        return res.status(429).json({ error: 'Too many OTP requests. Please wait a few minutes.' });
      }
      const { invoiceId, action: purpose } = body;
      if (!invoiceId || !['mark_settled', 'unmark', 'edit_payment'].includes(purpose)) {
        return res.status(400).json({ error: 'Valid invoiceId and action required' });
      }
      const otp = String(crypto.randomInt(100000, 999999));
      const otpHash = hashOtp(otp);
      const expiresAtIso = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      const inserted = await sbRest(cfg, 'otp_verifications', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          purpose,
          target_id: String(invoiceId),
          target_email: cfg.mailbox,
          otp_hash: otpHash,
          expires_at: expiresAtIso,
          created_by: actor.userId,
        },
      });
      const mailRes = await sendOtpEmail(cfg, cfg.mailbox, otp, invoiceId, purpose);
      const ch = Array.isArray(inserted) ? inserted[0] : inserted;
      return res.status(200).json({
        challengeId: ch.id,
        targetEmail: cfg.mailbox,
        deliveryMode: mailRes.deliveryMode,
        sent: mailRes.sent,
      });
    }

    if (action === 'otp-verify' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can confirm settlement' });
      const { challengeId, otpCode, invoiceId, action: purpose, paymentMode, paymentReference } = body;
      if (!isValidUuid(challengeId)) {
        return res.status(400).json({ error: 'Valid challengeId UUID required' });
      }
      const rows = await sbRest(
        cfg,
        `otp_verifications?select=*&id=eq.${encodeURIComponent(challengeId)}&limit=1`
      );
      const ch = rows?.[0];
      if (!ch || ch.target_id !== invoiceId || ch.purpose !== purpose) {
        return res.status(400).json({ error: 'Invalid OTP challenge' });
      }
      if (Number(ch.failed_attempts || 0) >= MAX_OTP_ATTEMPTS) {
        return res.status(429).json({ error: 'Challenge locked due to too many failed attempts. Request a new OTP.' });
      }
      if (ch.consumed_at || new Date(ch.expires_at).getTime() < Date.now()) {
        return res.status(400).json({ error: 'OTP expired or already used' });
      }
      if (!verifyOtp(String(otpCode || ''), ch.otp_hash)) {
        return await handleFailedOtpAttempt(cfg, ch, res, 'Incorrect 6-digit Email OTP');
      }

      await sbRest(cfg, `otp_verifications?id=eq.${encodeURIComponent(ch.id)}`, {
        method: 'PATCH',
        body: { consumed_at: new Date().toISOString() },
      });

      const patch =
        purpose === 'unmark'
          ? { settlement_status: 'unpaid', status: 'Pending', settled_at: null, otp_verified: true }
          : {
              settlement_status: 'settled',
              status: 'Paid',
              settled_at: new Date().toISOString(),
              payment_mode: paymentMode || 'UPI / NEFT',
              payment_reference: paymentReference || '',
              otp_verified: true,
            };

      const invRows = await sbRest(cfg, `invoices?id=eq.${encodeURIComponent(invoiceId)}`, {
        method: 'PATCH',
        prefer: 'return=representation',
        body: patch,
      });
      return res.status(200).json({ invoice: invRows?.[0] || patch });
    }

    if (action === 'whatsapp' && req.method === 'POST') {
      if (!actor.isAdmin) return res.status(403).json({ error: 'Only Admin can queue WhatsApp messages' });
      const phone = String(body.phone || '').replace(/\D/g, '');
      const message = String(body.message || '').trim();
      const clientName = String(body.clientName || 'Client').trim();
      if (!phone || !message) {
        return res.status(400).json({ error: 'Phone number and WhatsApp message are required' });
      }
      const queued = await sbRest(cfg, 'tally_sync_queue', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          source_type: 'whatsapp',
          source_id: `WA-ODS-${Date.now()}`,
          client_name: clientName,
          voucher_type: 'WhatsApp',
          amount: 0,
          date: new Date().toISOString().slice(0, 10),
          narration: message,
          sales_ledger: JSON.stringify({
            service: body.taskName || 'Compliance Checklist',
            attachPdf: false,
            sheetId: body.sheetId || '',
          }),
          party_ledger: phone,
          status: 'WA_PENDING',
          error_message: null,
        },
      });
      return res.status(201).json({
        ok: true,
        queuedToHost: true,
        queued: queued?.[0] || null,
        hostNote: `Queued in tally_sync_queue for Office PC WhatsApp QR Bot (${phone}).`,
      });
    }

    return res.status(400).json({ error: `Unsupported action or method: ${action}` });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'PMS API request failed' });
  }
};
