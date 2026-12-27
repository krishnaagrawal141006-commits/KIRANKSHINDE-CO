const {
  getTraceContext,
  logEvent,
  fetchWithTimeout,
  respondWithETag,
} = require('../_observability');

module.exports = async function handler(req, res) {
  const trace = getTraceContext(req, res);
  res.setHeader('Cache-Control', 'no-store');
  const allowed = ['GET', 'POST', 'PATCH', 'DELETE'];
  if (!allowed.includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, anon = process.env.SUPABASE_ANON_KEY;
  const admins = String(process.env.SUPABASE_ADMIN_EMAILS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  const auth = req.headers.authorization || '';

  if (!url || !key || !anon || !auth.startsWith('Bearer ')) {
    logEvent({ route: '/api/admin/deadlines', trace, status: 401 });
    return res.status(401).json({ error: 'Main Admin login required' });
  }

  try {
    const check = await fetchWithTimeout(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: auth } }, 6000);
    if (!check.ok) return res.status(401).json({ error: 'Admin session expired' });
    const admin = await check.json();
    if (!admins.length || !admins.includes(String(admin.email || '').toLowerCase())) {
      logEvent({ route: '/api/admin/deadlines', trace, role: 'employee', status: 403 });
      return res.status(403).json({ error: 'Only Main Admin can manage compliance deadlines' });
    }

    if (req.method === 'DELETE') {
      const id = req.query.id;
      if (!id) return res.status(400).json({ error: 'Deadline ID required' });
      const response = await fetchWithTimeout(`${url}/rest/v1/compliance_deadlines?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { apikey: key, Authorization: `Bearer ${key}` }
      }, 8000);
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        return res.status(response.status).json({ error: result.message || 'Could not delete deadline' });
      }
      logEvent({ route: '/api/admin/deadlines', action: 'DELETE', trace, role: 'admin', status: 200 });
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'POST') {
      let body = req.body || {};
      if (typeof req.body === 'string') {
        try { body = JSON.parse(req.body || '{}'); } catch { return res.status(400).json({ error: 'Invalid JSON payload' }); }
      }
      const id = String(body.id || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
      if (!id || !body.title || !body.category) {
        return res.status(400).json({ error: 'ID, title and category are required' });
      }
      const row = {
        id,
        category: body.category,
        category_label: body.category_label || body.category,
        category_class: body.category_class || 'cat-it',
        title: body.title,
        description: body.description || '',
        frequency: body.frequency || 'annual',
        due_day: body.due_day ? Number(body.due_day) : null,
        due_date: body.due_date || null,
        due_date_label: body.due_date_label || null,
        action_text: body.action_text || 'View compliance',
        source_url: body.source_url || null,
        is_active: body.is_active !== false,
        updated_at: new Date().toISOString()
      };
      const response = await fetchWithTimeout(`${url}/rest/v1/compliance_deadlines`, {
        method: 'POST',
        headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify(row)
      }, 8000);
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return res.status(response.status).json({ error: result.message || 'Could not create deadline' });
      logEvent({ route: '/api/admin/deadlines', action: 'POST', trace, role: 'admin', status: 201 });
      return res.status(201).json({ deadline: result[0] || row });
    }

    if (req.method === 'PATCH') {
      let body = req.body || {};
      if (typeof req.body === 'string') {
        try { body = JSON.parse(req.body || '{}'); } catch { return res.status(400).json({ error: 'Invalid JSON payload' }); }
      }
      if (!body.id) return res.status(400).json({ error: 'Deadline ID required' });
      const patch = {
        title: body.title,
        description: body.description,
        category: body.category,
        category_label: body.category_label,
        category_class: body.category_class,
        frequency: body.frequency,
        due_day: body.due_day ? Number(body.due_day) : null,
        due_date: body.due_date || null,
        due_date_label: body.due_date_label || null,
        action_text: body.action_text,
        source_url: body.source_url || null,
        is_active: body.is_active !== undefined ? Boolean(body.is_active) : undefined,
        updated_at: new Date().toISOString()
      };
      Object.keys(patch).forEach(k => patch[k] === undefined && delete patch[k]);
      const response = await fetchWithTimeout(`${url}/rest/v1/compliance_deadlines?id=eq.${encodeURIComponent(body.id)}`, {
        method: 'PATCH',
        headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify(patch)
      }, 8000);
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return res.status(response.status).json({ error: result.message || 'Could not update deadline' });
      logEvent({ route: '/api/admin/deadlines', action: 'PATCH', trace, role: 'admin', status: 200 });
      return res.status(200).json({ deadline: result[0] || patch });
    }

    const list = await fetchWithTimeout(`${url}/rest/v1/compliance_deadlines?select=*&order=id`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` }
    }, 8000);
    const data = await list.json().catch(() => []);
    res.setHeader('Vary', 'Authorization');
    logEvent({ route: '/api/admin/deadlines', action: 'GET', trace, role: 'admin', status: 200 });
    return respondWithETag(req, res, { deadlines: Array.isArray(data) ? data : [] }, 'private, max-age=0, must-revalidate');
  } catch (err) {
    const status = err.name === 'AbortError' ? 504 : 500;
    logEvent({ level: 'error', route: '/api/admin/deadlines', trace, status, error: err.message });
    return res.status(status).json({ error: err.message || 'Deadlines request failed' });
  }
};
