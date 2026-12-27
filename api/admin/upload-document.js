const ALLOWED_EXTENSIONS = new Set([
  'pdf', 'jpg', 'jpeg', 'png', 'webp', 'doc', 'docx',
  'xls', 'xlsx', 'csv', 'txt', 'zip', 'json', 'xml'
]);
const DANGEROUS_EXT_RE = /\.(exe|dll|bat|cmd|ps1|sh|msi|vbs|js|mjs|cjs|php|py|rb|html|htm|svg|scr|com|jar)(?:\.|$)/i;
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

function inspectUploadBytes(bytes, ext) {
  if (!bytes || !bytes.length) return 'Empty file payload rejected';
  if (bytes.length > MAX_UPLOAD_BYTES) return 'File exceeds 25 MB limit';
  // Block executable magic bytes (Windows PE/MZ, Linux ELF, Mach-O, shell shebang)
  if (bytes.length >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) return 'Executable binary (PE/MZ) rejected';
  if (bytes.length >= 4 && bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) return 'Executable binary (ELF) rejected';
  if (bytes.length >= 2 && bytes[0] === 0x23 && bytes[1] === 0x21) return 'Script file (#!) rejected';
  // Block HTML/SVG XSS masquerading as documents/images
  const head = bytes.subarray(0, 256).toString('utf8').toLowerCase();
  if (['pdf', 'jpg', 'jpeg', 'png', 'webp'].includes(ext) && (head.includes('<script') || head.includes('<!doctype html') || head.includes('<svg'))) {
    return 'Suspicious HTML/SVG script content detected inside document';
  }
  if (ext === 'pdf' && !bytes.subarray(0, 5).toString('ascii').startsWith('%PDF-')) {
    return 'Invalid PDF file signature';
  }
  return null;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, anon = process.env.SUPABASE_ANON_KEY;
  const admins = String(process.env.SUPABASE_ADMIN_EMAILS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean); const auth = req.headers.authorization || '';
  if (!url || !key || !anon || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Main Admin login required' });
  const check = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: auth } }); if (!check.ok) return res.status(401).json({ error: 'Admin session expired' }); const user = await check.json(); if (!admins.length || !admins.includes(String(user.email || '').toLowerCase())) return res.status(403).json({ error: 'Only Main Admin can upload documents' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); if (!body.clientId || !body.fileName || !body.dataBase64) return res.status(400).json({ error: 'Client, file name and file data are required' });

  const rawName = String(body.fileName).trim();
  const extMatch = rawName.toLowerCase().match(/\.([a-z0-9]+)$/);
  if (!extMatch || !ALLOWED_EXTENSIONS.has(extMatch[1]) || DANGEROUS_EXT_RE.test(rawName)) {
    return res.status(400).json({ error: 'Unsupported or potentially dangerous file name/type rejected.' });
  }

  const safeClientId = String(body.clientId).trim().replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.+/g, '_').slice(0, 80);
  if (!safeClientId) return res.status(400).json({ error: 'Invalid clientId' });
  const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '').slice(0, 120) || 'file';
  const path = `${safeClientId}/${Date.now()}-${safeName}`;
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  const bytes = Buffer.from(body.dataBase64, 'base64');

  const scanError = inspectUploadBytes(bytes, extMatch[1]);
  if (scanError) {
    return res.status(400).json({ error: `Upload blocked by security scan: ${scanError}` });
  }

  const upload = await fetch(`${url}/storage/v1/object/client-documents/${encodedPath}`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': body.contentType || 'application/octet-stream', 'x-upsert': 'false' }, body: bytes }); const result = await upload.json().catch(() => ({})); if (!upload.ok) return res.status(upload.status).json({ error: result.message || 'Document upload failed' });
  const signed = await fetch(`${url}/storage/v1/object/sign/client-documents/${encodedPath}`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600 }) }); const signedData = await signed.json().catch(() => ({}));
  return res.status(201).json({ path, signedUrl: signedData.signedURL ? `${url}/storage/v1${signedData.signedURL}` : null, scanned: 'signature-verified' });
};
