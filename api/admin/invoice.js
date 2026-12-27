const {
  getTraceContext,
  logEvent,
  fetchWithTimeout,
  respondWithETag,
  parsePagination,
  paginateArray,
  getIdempotencyKey,
} = require('../_observability');

module.exports = async function handler(req, res) {
  const trace = getTraceContext(req, res);
  if (!['GET', 'POST', 'PATCH'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST, PATCH');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anon = process.env.SUPABASE_ANON_KEY;
  const admins = String(process.env.SUPABASE_ADMIN_EMAILS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  const auth = req.headers.authorization || '';

  if (!url || !key || !anon || !auth.startsWith('Bearer ')) {
    logEvent({ route: '/api/admin/invoice', trace, status: 401 });
    return res.status(401).json({ error: 'Main Admin login required' });
  }

  try {
    const check = await fetchWithTimeout(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: auth } }, 6000);
    if (!check.ok) return res.status(401).json({ error: 'Admin session expired' });
    const user = await check.json();
    if (!admins.length || !admins.includes(String(user.email || '').toLowerCase())) {
      logEvent({ route: '/api/admin/invoice', trace, role: 'employee', status: 403 });
      return res.status(403).json({ error: 'Only Main Admin can manage invoices' });
    }

    if (req.method === 'GET') {
      const list = await fetchWithTimeout(`${url}/rest/v1/invoices?select=*&order=created_at.desc`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` }
      }, 8000);
      const rows = await list.json().catch(() => []);
      if (!list.ok) {
        logEvent({ level: 'error', route: '/api/admin/invoice', trace, role: 'admin', status: list.status });
        return res.status(list.status).json({ error: 'Could not list invoices' });
      }
      const pagination = parsePagination(req.query || {}, 50, 200);
      const { items, pagination: meta } = paginateArray(Array.isArray(rows) ? rows : [], pagination);
      res.setHeader('Vary', 'Authorization');
      logEvent({ route: '/api/admin/invoice', trace, role: 'admin', status: 200, meta: { count: items.length, total: meta.total } });
      return respondWithETag(req, res, { invoices: items, pagination: meta }, 'private, max-age=0, must-revalidate');
    }

    let body = req.body || {};
    if (typeof req.body === 'string') {
      try { body = JSON.parse(req.body || '{}'); } catch { return res.status(400).json({ error: 'Invalid JSON payload' }); }
    }
    const idempotencyKey = getIdempotencyKey(req, body);
    const id = String(body.id || (idempotencyKey ? `IDEMP-${idempotencyKey}` : '')).trim();
    if (!id) return res.status(400).json({ error: 'Invoice id required' });

    // Durable idempotency guard on POST: if same id already exists, return existing invoice instead of overwriting/duplicating.
    if (req.method === 'POST' && idempotencyKey) {
      const dupRes = await fetchWithTimeout(`${url}/rest/v1/invoices?id=eq.${encodeURIComponent(id)}&select=*&limit=1`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` }
      }, 6000);
      const dupRows = await dupRes.json().catch(() => []);
      if (Array.isArray(dupRows) && dupRows[0]) {
        logEvent({ route: '/api/admin/invoice', trace, role: 'admin', status: 200, meta: { idempotentReplay: true } });
        return res.status(200).json({ invoice: dupRows[0], idempotentReplay: true });
      }
    }

    const row = req.method === 'POST'
      ? { id, client_id: body.clientId || null, client_name: body.clientName || 'Client', service: body.service || 'Professional service', amount: Number(body.amount || 0), status: 'Pending', due_date: body.dueDate || null, created_by: user.id }
      : { status: body.status, client_name: body.clientName, service: body.service, amount: body.amount === undefined ? undefined : Number(body.amount), due_date: body.dueDate || null };

    const result = await fetchWithTimeout(`${url}/rest/v1/invoices${req.method === 'PATCH' ? `?id=eq.${encodeURIComponent(id)}` : ''}`, {
      method: req.method,
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation,resolution=merge-duplicates' },
      body: JSON.stringify(row)
    }, 8000);
    const data = await result.json().catch(() => ({}));
    if (!result.ok) {
      logEvent({ level: 'error', route: '/api/admin/invoice', trace, role: 'admin', status: result.status, error: data.message });
      return res.status(result.status).json({ error: data.message || 'Invoice save failed' });
    }
    logEvent({ route: '/api/admin/invoice', action: req.method, trace, role: 'admin', status: 200 });
    return res.status(200).json({ invoice: Array.isArray(data) ? (data[0] || null) : null });
  } catch (err) {
    const status = err.name === 'AbortError' ? 504 : 500;
    logEvent({ level: 'error', route: '/api/admin/invoice', trace, role: 'admin', status, error: err.message });
    return res.status(status).json({ error: err.message || 'Invoice request failed' });
  }
};
