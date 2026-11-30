import { NextResponse } from 'next/server';
import { resolvePmsActor } from '@/lib/supabase/admin';
import { createEngagementOrTemplate } from '@/lib/pms-repository';

export async function POST(request: Request) {
  try {
    const actor = await resolvePmsActor(request);
    if (!actor.authenticated || !actor.isAdmin) {
      return NextResponse.json({ error: 'Admin access required to create engagements' }, { status: 403 });
    }
    const body = await request.json();
    if (!body.clientId || !body.taskMasterId || !body.dueDate) {
      return NextResponse.json({ error: 'clientId, taskMasterId, and dueDate are required' }, { status: 400 });
    }
    const task = await createEngagementOrTemplate({
      clientId: String(body.clientId),
      taskMasterId: Number(body.taskMasterId),
      assigneeId: body.assigneeId ? String(body.assigneeId) : null,
      dueDate: String(body.dueDate),
      makeRecurring: Boolean(body.makeRecurring),
      frequency: body.frequency,
    });
    return NextResponse.json({ task });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create engagement' },
      { status: 400 }
    );
  }
}
