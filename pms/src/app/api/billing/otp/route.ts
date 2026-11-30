import { NextResponse } from 'next/server';
import { resolvePmsActor } from '@/lib/supabase/admin';
import { confirmSettlementWithOtp, requestSettlementOtp } from '@/lib/pms-repository';

export async function POST(request: Request) {
  try {
    const actor = await resolvePmsActor(request);
    if (!actor.authenticated || !actor.isAdmin) {
      return NextResponse.json({ error: 'Admin access required for invoice settlement' }, { status: 403 });
    }

    const body = await request.json();
    const phase = body.phase === 'verify' ? 'verify' : 'request';
    const invoiceId = String(body.invoiceId || '').trim();
    const action = ['mark_settled', 'unmark', 'edit_payment'].includes(body.action)
      ? (body.action as 'mark_settled' | 'unmark' | 'edit_payment')
      : 'mark_settled';

    if (!invoiceId) {
      return NextResponse.json({ error: 'invoiceId is required' }, { status: 400 });
    }

    if (phase === 'request') {
      const challenge = await requestSettlementOtp({
        invoiceId,
        action,
        userId: actor.userId,
      });
      return NextResponse.json(challenge);
    }

    if (!body.challengeId || !body.otpCode) {
      return NextResponse.json({ error: 'challengeId and 6-digit otpCode are required' }, { status: 400 });
    }

    const invoice = await confirmSettlementWithOtp({
      challengeId: String(body.challengeId),
      otpCode: String(body.otpCode),
      invoiceId,
      action,
      paymentMode: body.paymentMode,
      paymentReference: body.paymentReference,
    });

    return NextResponse.json({ invoice });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'OTP verification failed' },
      { status: 400 }
    );
  }
}
