const {
  getTraceContext,
  logEvent,
  fetchWithTimeout,
  callWithResilience,
} = require('../_observability');

const ALLOWED_ORIGINS = ['cakiran.co.in', 'kirankshinde-co.vercel.app', 'localhost', '127.0.0.1'];

function checkRateLimit(ip, max = 10, windowMs = 10 * 60 * 1000) {
  globalThis.__ksReviewRate = globalThis.__ksReviewRate || new Map();
  const now = Date.now();
  const recent = (globalThis.__ksReviewRate.get(ip) || []).filter(ts => now - ts < windowMs);
  if (recent.length >= max) return false;
  recent.push(now);
  globalThis.__ksReviewRate.set(ip, recent);
  return true;
}

module.exports = async function handler(req, res) {
  const trace = getTraceContext(req, res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  // Public customer review page: protect via Origin check + strict per-IP rate limit + low max_tokens (no admin auth).
  const origin = String(req.headers?.origin || req.headers?.referer || '');
  if (origin && !ALLOWED_ORIGINS.some(host => origin.includes(host))) {
    logEvent({ route: '/api/admin/review-drafts', trace, status: 403, error: 'origin_blocked' });
    return res.status(403).json({ error: 'Cross-origin request blocked.' });
  }

  const ip = String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  if (!checkRateLimit(ip, 10, 10 * 60 * 1000)) {
    logEvent({ route: '/api/admin/review-drafts', trace, status: 429, error: 'rate_limited' });
    return res.status(429).json({ error: 'Too many review draft requests. Please wait a few minutes.' });
  }

  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(503).json({ error: 'GROQ_API_KEY is not configured on the server.' });

  let body = req.body || {};
  if (typeof req.body === 'string') {
    try { body = JSON.parse(req.body || '{}'); } catch { return res.status(400).json({ error: 'Invalid JSON payload' }); }
  }
  const { feedback } = body;
  if (!feedback || !String(feedback).trim()) return res.status(400).json({ error: 'Feedback is required.' });

  const prompt = `Write exactly 3 different, short, natural English Google review options for Kiran K. Shinde & Co., Chartered Accountants in Boisar. Turn all selected facts into ONE complete, grammatically natural sentence per option. HARD RULES: output only the sentence; no bullets, numbering, labels, prefixes, rating numbers, star counts, “5/5”, “four stars”, hyphens, or metadata. Do not mention the rating at all. Keep each sentence 50-100 characters, sound like a normal person, and never invent facts beyond the input. Customer-selected facts: ${String(feedback).slice(0, 400)}`;

  try {
    const response = await callWithResilience('groq', () =>
      fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'openai/gpt-oss-20b', temperature: 0.7, max_tokens: 180, messages: [{ role: 'user', content: prompt }] })
      }, 8000),
      { retries: 1, baseDelayMs: 250 }
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      logEvent({ level: 'error', route: '/api/admin/review-drafts', trace, status: response.status, error: data.error?.message });
      return res.status(response.status).json({ error: data.error?.message || 'Draft generation failed.' });
    }
    const drafts = String(data.choices?.[0]?.message?.content || '').split(/\n+/).map(s => s.replace(/^\s*(?:[-*]|\d+[.)])\s*/, '').trim()).filter(Boolean).slice(0, 3);
    logEvent({ route: '/api/admin/review-drafts', trace, status: 200, meta: { draftCount: drafts.length } });
    return res.status(200).json({ drafts });
  } catch (err) {
    const status = err.circuitOpen ? 503 : (err.name === 'AbortError' ? 504 : 502);
    logEvent({ level: 'error', route: '/api/admin/review-drafts', trace, status, error: err.message });
    return res.status(status).json({ error: err.message || 'Draft generation failed.' });
  }
};
