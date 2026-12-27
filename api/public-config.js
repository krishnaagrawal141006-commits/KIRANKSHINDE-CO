const { getTraceContext, logEvent, respondWithETag } = require('./_observability');

module.exports = function handler(req, res) {
  const trace = getTraceContext(req, res);
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.setHeader('Cache-Control', 'no-store');
    logEvent({ route: '/api/public-config', trace, status: 405 });
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // These are browser-safe public settings only. Never add service-role keys here.
  const payload = {
    url: process.env.SUPABASE_URL || '',
    publishableKey: process.env.SUPABASE_ANON_KEY || '',
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    uploadPreset: process.env.CLOUDINARY_UPLOAD_PRESET || '',
    turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || ''
  };
  logEvent({ route: '/api/public-config', trace, status: 200 });
  return respondWithETag(req, res, payload, 'public, max-age=60, must-revalidate');
};
