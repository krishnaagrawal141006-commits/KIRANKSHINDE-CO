import { NextResponse } from 'next/server';
import { TASK_STATUSES, type TaskStatus } from '@/types/pms';
import { resolvePmsActor } from '@/lib/supabase/admin';
import { recordTaskProgress } from '@/lib/pms-repository';

export async function POST(request: Request) {
  try {
    const actor = await resolvePmsActor(request);
    if (!actor.authenticated) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const body = await request.json();
    const status = String(body.status || '') as TaskStatus;
    const timeSpentMinutes = Number(body.timeSpentMinutes);
    const remark = String(body.remark || '').trim();

    if (!body.clientTaskId || !TASK_STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Valid clientTaskId and status are required' }, { status: 400 });
    }
    if (!Number.isFinite(timeSpentMinutes) || timeSpentMinutes <= 0) {
      return NextResponse.json({ error: 'Time Spent (> 0 minutes) is mandatory' }, { status: 400 });
    }
    if (!remark) {
      return NextResponse.json({ error: 'Work remark is mandatory before saving status' }, { status: 400 });
    }

    const res = await recordTaskProgress({
      clientTaskId: String(body.clientTaskId),
      userId: actor.userId,
      actorName: actor.email || 'Team Member',
      status,
      timeSpentMinutes,
      remark,
    });
    return NextResponse.json(res);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update progress' },
      { status: 400 }
    );
  }
}
