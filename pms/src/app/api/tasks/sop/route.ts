import { NextResponse } from 'next/server';
import { resolvePmsActor } from '@/lib/supabase/admin';
import { updateMasterSopSteps } from '@/lib/pms-repository';

export async function PATCH(request: Request) {
  try {
    const actor = await resolvePmsActor(request);
    if (!actor.authenticated || !actor.isAdmin) {
      return NextResponse.json({ error: 'Only Admin can edit Process SOP steps' }, { status: 403 });
    }
    const body = await request.json();
    if (!body.taskMasterId || !Array.isArray(body.sopSteps)) {
      return NextResponse.json({ error: 'taskMasterId and sopSteps array are required' }, { status: 400 });
    }
    const updated = await updateMasterSopSteps(Number(body.taskMasterId), body.sopSteps);
    return NextResponse.json({ taskMaster: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update SOP steps' },
      { status: 400 }
    );
  }
}
