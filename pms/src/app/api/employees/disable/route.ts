import { NextResponse } from 'next/server';
import { resolvePmsActor } from '@/lib/supabase/admin';
import { disableEmployeeAndTransfer } from '@/lib/pms-repository';

export async function POST(request: Request) {
  try {
    const actor = await resolvePmsActor(request);
    if (!actor.authenticated || !actor.isAdmin) {
      return NextResponse.json({ error: 'Admin access required to disable team members' }, { status: 403 });
    }
    const body = await request.json();
    if (!body.exitedEmployeeId || !body.replacementEmployeeId) {
      return NextResponse.json(
        { error: 'exitedEmployeeId and replacementEmployeeId are required' },
        { status: 400 }
      );
    }
    const result = await disableEmployeeAndTransfer({
      exitedEmployeeId: String(body.exitedEmployeeId),
      replacementEmployeeId: String(body.replacementEmployeeId),
      exitDate: String(body.exitDate || new Date().toISOString().slice(0, 10)),
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to transfer staff assignments' },
      { status: 400 }
    );
  }
}
