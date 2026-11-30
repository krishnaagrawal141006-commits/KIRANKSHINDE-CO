import { NextResponse } from 'next/server';
import { buildWhatsAppChecklistMessage } from '@/lib/ods-workflows';
import { resolvePmsActor } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    const actor = await resolvePmsActor(request);
    if (!actor.authenticated) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const phone = String(body.phone || '').replace(/\D/g, '');
    const clientName = String(body.clientName || 'Client');
    const taskName = String(body.taskName || 'Compliance Filing');
    const portalBase = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.cakiran.co.in').replace(/\/+$/, '');

    const uploadUrl = `${portalBase}/portal/upload.html?client=${encodeURIComponent(clientName)}`;

    const built = buildWhatsAppChecklistMessage({
      clientName,
      taskName,
      departmentName: body.departmentName || null,
      taskMasterId: body.taskMasterId ? Number(body.taskMasterId) : null,
      sheetId: body.sheetId || null,
      dueDate: body.dueDate || null,
      periodLabel: body.periodLabel || null,
      uploadUrl,
      clientType: body.clientType === 'new' ? 'new' : 'regular',
      customItems: Array.isArray(body.customItems) ? body.customItems : undefined,
    });

    const customMsg = typeof body.message === 'string' && body.message.trim() ? body.message : built.message;

    const bridgeBase = (process.env.TALLY_BRIDGE_URL || 'https://kirankshinde-co.vercel.app').replace(/\/+$/, '');
    const bridgeToken = process.env.TALLY_BRIDGE_TOKEN || 'ks_tally_secret_2026';

    let queuedToHost = false;
    let hostNote = `Prepared WhatsApp client data reminder using ODS sheet "${built.sheet.sheetName}".`;

    if (phone.length >= 10 && process.env.PMS_ALLOW_EXTERNAL_WA_PUSH === 'true') {
      const pushRes = await fetch(`${bridgeBase}/api/tally/whatsapp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-bridge-token': bridgeToken,
        },
        body: JSON.stringify({
          clientName,
          phone,
          message: customMsg,
          attachPdf: false,
        }),
      });
      queuedToHost = pushRes.ok;
      hostNote = pushRes.ok
        ? `Queued in tally_whatsapp_queue for office single-host QR Python bot (${built.sheet.sheetName}).`
        : `WhatsApp queue returned ${pushRes.status}`;
    }

    return NextResponse.json({
      queuedToHost,
      phone,
      message: customMsg,
      uploadUrl,
      matchedOdsSheet: {
        id: built.sheet.id,
        sheetName: built.sheet.sheetName,
        title: built.sheet.title,
      },
      documentsChecklist: built.checklistItems,
      hostNote,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to prepare WhatsApp reminder' },
      { status: 400 }
    );
  }
}
