import { NextResponse } from 'next/server';
import { resolvePmsActor } from '@/lib/supabase/admin';
import { persistReassignment } from '@/lib/pms-repository';

export async function POST(request: Request) {
  try {
    const actor = await resolvePmsActor(request);
    if (!actor.authenticated || !actor.isAdmin) {
      return NextResponse.json({ error: 'Admin access required to reassign engagements' }, { status: 403 });
    }
    const body = await request.json();
    if (!body.clientTaskId) {
      return NextResponse.json({ error: 'clientTaskId is required' }, { status: 400 });
    }
    const task = await persistReassignment(String(body.clientTaskId), body.newAssigneeId || null);
    return NextResponse.json({ task });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to reassign task' },
      { status: 400 }
    );
  }
}
