import { NextResponse } from 'next/server';
import { resolvePmsActor } from '@/lib/supabase/admin';
import { createOrConvertInvoice } from '@/lib/pms-repository';
import type { GstMode, InvoiceLineItem, InvoiceType } from '@/types/pms';

export async function POST(request: Request) {
  try {
    const actor = await resolvePmsActor(request);
    if (!actor.authenticated || !actor.isAdmin) {
      return NextResponse.json({ error: 'Only Admin can generate or convert invoices' }, { status: 403 });
    }

    const body = await request.json();
    const invoiceType: InvoiceType = body.invoiceType === 'proforma' ? 'proforma' : 'final';
    const billingEntityId = String(body.billingEntityId || 'kks_gst');
    const clientId = String(body.clientId || '');
    const lineItems = Array.isArray(body.lineItems) ? (body.lineItems as InvoiceLineItem[]) : [];
    const gstMode: GstMode = body.gstMode === 'igst' ? 'igst' : body.gstMode === 'none' ? 'none' : 'cgst_sgst';

    if (!clientId || lineItems.length === 0) {
      return NextResponse.json({ error: 'clientId and at least one billing line item are required' }, { status: 400 });
    }

    const invoice = await createOrConvertInvoice({
      invoiceType,
      billingEntityId,
      clientId,
      lineItems,
      gstMode,
      dueDate: body.dueDate,
      convertFromProformaId: body.convertFromProformaId,
      pushToTally: Boolean(body.pushToTally),
    });

    return NextResponse.json({ invoice });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create invoice' },
      { status: 400 }
    );
  }
}
