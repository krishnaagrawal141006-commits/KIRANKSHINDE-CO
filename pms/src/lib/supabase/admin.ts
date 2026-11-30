import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { hasServiceRoleConfig, SUPABASE_PUBLIC_CONFIG } from './config.ts';

export function getSupabaseServiceClient(): SupabaseClient | null {
  if (!hasServiceRoleConfig()) return null;
  return createClient(SUPABASE_PUBLIC_CONFIG.url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function resolvePmsActor(request: Request): Promise<{
  authenticated: boolean;
  isAdmin: boolean;
  userId: string | null;
  email: string;
  role: string;
}> {
  const auth = request.headers.get('authorization') || '';
  const allowDevBypass = !hasServiceRoleConfig() || process.env.PMS_ALLOW_LOCAL_PREVIEW === 'true';

  if (!auth.startsWith('Bearer ')) {
    if (allowDevBypass) {
      return {
        authenticated: true,
        isAdmin: true,
        userId: null,
        email: 'info@cakiran.co.in',
        role: 'admin',
      };
    }
    return { authenticated: false, isAdmin: false, userId: null, email: '', role: 'guest' };
  }

  const token = auth.slice(7).trim();
  const anon = createClient(SUPABASE_PUBLIC_CONFIG.url, SUPABASE_PUBLIC_CONFIG.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await anon.auth.getUser(token);
  if (error || !data.user) {
    return { authenticated: false, isAdmin: false, userId: null, email: '', role: 'guest' };
  }

  const email = (data.user.email || '').toLowerCase();
  const adminAllowList = (process.env.SUPABASE_ADMIN_EMAILS || 'info@cakiran.co.in,kirankshinde@cakiran.co.in')
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);

  let dbRole = String(data.user.user_metadata?.role || 'employee').toLowerCase();
  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data: emp } = await svc
      .from('employees')
      .select('role, is_active')
      .eq('auth_user_id', data.user.id)
      .maybeSingle();
    if (emp?.role) dbRole = String(emp.role).toLowerCase();
  }

  const isAdmin =
    adminAllowList.includes(email) || ['admin', 'partner', 'ca', 'superadmin'].includes(dbRole);

  return {
    authenticated: true,
    isAdmin,
    userId: data.user.id,
    email,
    role: isAdmin ? 'admin' : dbRole || 'employee',
  };
}
