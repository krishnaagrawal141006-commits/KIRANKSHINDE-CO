'use client';

import { createBrowserClient } from '@supabase/ssr';
import { SUPABASE_PUBLIC_CONFIG } from './config';

let browserClient: ReturnType<typeof createBrowserClient> | null = null;

export function createPmsBrowserClient() {
  if (!browserClient) {
    browserClient = createBrowserClient(SUPABASE_PUBLIC_CONFIG.url, SUPABASE_PUBLIC_CONFIG.anonKey);
  }
  return browserClient;
}
