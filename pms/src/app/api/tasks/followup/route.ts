import { NextResponse } from 'next/server';
import { resolvePmsActor } from '@/lib/supabase/admin';
import { updateTaskFollowUpAndCalendar } from '@/lib/pms-repository';

export async function POST(request: Request) {
  try {
    const actor = await resolvePmsActor(request);
    if (!actor.authenticated) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const body = await request.json();
    if (!body.clientTaskId || !body.dueDate) {
      return NextResponse.json({ error: 'clientTaskId and dueDate (YYYY-MM-DD) are required' }, { status: 400 });
    }
    const calendarSync = await updateTaskFollowUpAndCalendar(String(body.clientTaskId), String(body.dueDate));
    return NextResponse.json(calendarSync);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update follow-up date' },
      { status: 400 }
    );
  }
}
