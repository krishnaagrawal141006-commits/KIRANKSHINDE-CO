export const SUPABASE_PUBLIC_CONFIG = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || 'https://jtjemrtfjrrqngmybugk.supabase.co',
  anonKey:
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    'sb_publishable_wFBUy1OeFQkqq2LSYQuP2A_MBi0tJ6n',
};

export function hasServiceRoleConfig(): boolean {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  return Boolean(key && !key.includes('your_service_role_key'));
}
