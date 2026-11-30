import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getIndianFyCode } from '@/lib/gst';
import { resolvePmsActor } from '@/lib/supabase/admin';

const SUBFOLDER_MAP: Record<string, string> = {
  kyc: '01_KYC_and_Certificates',
  gst: '02_GST_Documents',
  tax: '03_Income_Tax_and_Audit',
  bank: '04_Bank_Statements_and_Bills',
  workPapers: '05_CA_Employee_Work_Papers',
};

function safeSegment(value: string): string {
  return String(value || 'Client')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 64);
}

/**
 * Admin document local-folder save hook:
 * 1) Forwards to running Electron Local Vault bridge if reachable; or
 * 2) When running on the local office PC, saves into FY-structured HDD folder:
 *    storage/clients/<Client>/<FY>/<01..05>/<Working|Final_Shareable>/<file>
 */
export async function POST(request: Request) {
  try {
    const actor = await resolvePmsActor(request);
    if (!actor.authenticated || !actor.isAdmin) {
      return NextResponse.json({ error: 'Only Admin can download documents to Local Vault' }, { status: 403 });
    }

    const body = await request.json();
    const clientSlug = safeSegment(body.clientName || body.clientId || 'General_Client');
    const fy = `FY_${getIndianFyCode()}`;
    const categoryFolder = SUBFOLDER_MAP[body.category] || '05_CA_Employee_Work_Papers';
    const visibilityFolder = body.visibility === 'final' ? 'Final_Shareable' : 'Working';
    const fileName = path.basename(String(body.fileName || 'Document.txt')).replace(/[^a-zA-Z0-9._ -]/g, '_');

    const localBridgeUrl = process.env.LOCAL_VAULT_BRIDGE_URL || 'http://127.0.0.1:49752';
    const payloadContent =
      body.dataBase64 && typeof body.dataBase64 === 'string'
        ? Buffer.from(body.dataBase64, 'base64')
        : Buffer.from(
            String(body.textContent || `FinSync OS Vault PlaceHolder\nClient: ${clientSlug}\nFile: ${fileName}\nSaved: ${new Date().toISOString()}\n`),
            'utf8'
          );

    // Try Electron local bridge HTTP hook first if active on the office PC
    try {
      const bridgeRes = await fetch(`${localBridgeUrl}/vault/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: clientSlug,
          fy,
          categoryFolder,
          visibilityFolder,
          fileName,
          dataBase64: payloadContent.toString('base64'),
        }),
        signal: AbortSignal.timeout(1200),
      });
      if (bridgeRes.ok) {
        const data = await bridgeRes.json();
        return NextResponse.json({ ok: true, mode: 'electron_bridge', ...data });
      }
    } catch {
      // Electron HTTP hook optional; fall back to repo-local storage folder on office host
    }

    const storageRoot = path.resolve(process.cwd(), '..', 'storage', 'clients');
    const targetDir = path.join(storageRoot, clientSlug, fy, categoryFolder, visibilityFolder);
    fs.mkdirSync(targetDir, { recursive: true });
    const fullPath = path.join(targetDir, fileName);
    fs.writeFileSync(fullPath, payloadContent);

    return NextResponse.json({
      ok: true,
      mode: 'local_hdd_folder',
      savedPath: fullPath,
      fy,
      categoryFolder,
      visibilityFolder,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed saving to Local Vault' },
      { status: 400 }
    );
  }
}
