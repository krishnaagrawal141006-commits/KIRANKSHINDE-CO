const {
  getTraceContext,
  logEvent,
  fetchWithTimeout,
  respondWithETag,
  parsePagination,
  paginateArray,
} = require('../_observability');

module.exports = async function handler(req, res) {
  const trace = getTraceContext(req, res);
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    logEvent({ route: '/api/admin/list-tasks', trace, status: 405 });
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, anon = process.env.SUPABASE_ANON_KEY;
  const admins = String(process.env.SUPABASE_ADMIN_EMAILS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  const auth = req.headers.authorization || '';

  if (!url || !key || !anon || !auth.startsWith('Bearer ')) {
    logEvent({ route: '/api/admin/list-tasks', trace, status: 401 });
    return res.status(401).json({ error: 'Main Admin login required' });
  }

  const check = await fetchWithTimeout(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: auth } }, 6000);
  if (!check.ok) {
    logEvent({ route: '/api/admin/list-tasks', trace, status: 401 });
    return res.status(401).json({ error: 'Admin session expired' });
  }
  const admin = await check.json();
  if (!admins.length || !admins.includes(String(admin.email || '').toLowerCase())) {
    logEvent({ route: '/api/admin/list-tasks', trace, role: 'employee', status: 403 });
    return res.status(403).json({ error: 'Only Main Admin can view tasks' });
  }

  try {
    // Parallel batched fetches (no N+1 per-task client queries)
    const [tasksRes, clientsRes] = await Promise.all([
      fetchWithTimeout(`${url}/rest/v1/compliance_tasks?select=*&order=created_at.desc`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` }
      }, 8000),
      fetchWithTimeout(`${url}/rest/v1/clients?select=id,name`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` }
      }, 8000),
    ]);
    const [tasksData, clientsData] = await Promise.all([
      tasksRes.json().catch(() => []),
      clientsRes.json().catch(() => []),
    ]);

    const clientMap = {};
    if (Array.isArray(clientsData)) {
      clientsData.forEach(c => { clientMap[c.id] = c.name; });
    }

    const mapped = (Array.isArray(tasksData) ? tasksData : []).map(t => ({
      id: t.id,
      clientId: t.client_id,
      client: clientMap[t.client_id] || t.client_id || 'Client',
      taskName: t.task_name,
      assigned: t.assigned_employee_email || 'Unassigned',
      assignedEmail: t.assigned_employee_email || '',
      stage: t.stage || 'todo',
      dueDate: t.due_date || 'To be scheduled',
      remarks: Array.isArray(t.remarks) ? t.remarks : [],
      tag: 'tag-gst',
      createdAt: t.created_at
    }));

    const pagination = parsePagination(req.query || {}, 50, 200);
    const { items, pagination: meta } = paginateArray(mapped, pagination);
    res.setHeader('Vary', 'Authorization');
    logEvent({ route: '/api/admin/list-tasks', trace, role: 'admin', status: 200, meta: { count: items.length, total: meta.total } });
    return respondWithETag(req, res, { tasks: items, pagination: meta }, 'private, max-age=0, must-revalidate');
  } catch (err) {
    const status = err.name === 'AbortError' ? 504 : 500;
    logEvent({ level: 'error', route: '/api/admin/list-tasks', trace, role: 'admin', status, error: err.message });
    return res.status(status).json({ error: err.message || 'Failed to list tasks' });
  }
};
