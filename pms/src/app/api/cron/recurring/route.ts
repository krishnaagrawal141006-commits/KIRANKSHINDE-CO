import { NextResponse } from 'next/server';
import { resolvePmsActor } from '@/lib/supabase/admin';
import { runZeroApprovalRecurringEngine } from '@/lib/pms-repository';

async function handleRecurring(request: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = request.headers.get('authorization') || '';
    const hasCronSecret = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

    if (!hasCronSecret) {
      const actor = await resolvePmsActor(request);
      if (!actor.authenticated || !actor.isAdmin) {
        return NextResponse.json({ error: 'Unauthorized recurring trigger' }, { status: 401 });
      }
    }

    const url = new URL(request.url);
    const asOf = url.searchParams.get('asOf') || undefined;
    const result = await runZeroApprovalRecurringEngine(asOf);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Recurring generator failed' },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleRecurring(request);
}

export async function POST(request: Request) {
  return handleRecurring(request);
}
