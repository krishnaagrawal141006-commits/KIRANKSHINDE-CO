import { NextResponse } from 'next/server';
import { resolvePmsActor } from '@/lib/supabase/admin';
import { getPmsBootstrap } from '@/lib/pms-repository';

export async function GET(request: Request) {
  try {
    const actor = await resolvePmsActor(request);
    if (!actor.authenticated) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const data = await getPmsBootstrap();
    return NextResponse.json({ ...data, actor });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load PMS data' },
      { status: 500 }
    );
  }
}
