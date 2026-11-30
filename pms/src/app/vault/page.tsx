'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { BookOpenCheck, ExternalLink, FolderDown, QrCode, Send } from 'lucide-react';
import seedMeta from '@/data/finsync_master_seed.json';
import { AppShell } from '@/components/pms/AppShell';
import {
  buildWhatsAppChecklistMessage,
  getAllOdsWorkflowSheets,
  getOdsWorkflowSheetById,
} from '@/lib/ods-workflows';
import { usePmsWorkspace } from '@/lib/usePmsWorkspace';

export default function VaultAndConnectorsPage() {
  const { data, loading, error, roleView, auth, toggleRoleView, saveToLocalVault, sendWhatsAppReminder } =
    usePmsWorkspace();
  const [clientName, setClientName] = useState('Anand_K_More');
  const [category, setCategory] = useState('gst');
  const [visibility, setVisibility] = useState<'working' | 'final'>('final');
  const [fileName, setFileName] = useState('GSTR3B_Oct2026_Ack.txt');
  const [vaultResult, setVaultResult] = useState<string | null>(null);

  // WhatsApp ODS Reminder composer state
  const allOdsSheets = useMemo(() => getAllOdsWorkflowSheets(), []);
  const [selectedClientId, setSelectedClientId] = useState<string>('client-anand-more');
  const [selectedSheetId, setSelectedSheetId] = useState<string>('gst_1_and_3b');
  const [clientType, setClientType] = useState<'regular' | 'new'>('regular');
  const [customWaMessage, setCustomWaMessage] = useState<string>('');
  const [waManuallyEdited, setWaManuallyEdited] = useState(false);
  const [waSendStatus, setWaSendStatus] = useState<string | null>(null);
  const [sendingWa, setSendingWa] = useState(false);

  const selectedClient = useMemo(() => {
    const clients = data?.clients || [];
    return clients.find((c) => c.id === selectedClientId) || clients[0] || null;
  }, [data, selectedClientId]);

  const selectedSheet = useMemo(
    () => getOdsWorkflowSheetById(selectedSheetId) || allOdsSheets[3] || allOdsSheets[0],
    [selectedSheetId, allOdsSheets]
  );

  const generatedWa = useMemo(() => {
    const cname = selectedClient?.name || 'Valued Client';
    const uploadUrl = `https://www.cakiran.co.in/portal/upload.html?client=${encodeURIComponent(cname)}`;
    return buildWhatsAppChecklistMessage({
      clientName: cname,
      taskName: selectedSheet?.title || 'Compliance Return Filing',
      sheetId: selectedSheet?.id,
      uploadUrl,
      clientType,
    });
  }, [selectedClient, selectedSheet, clientType]);

  useEffect(() => {
    if (!waManuallyEdited) {
      setCustomWaMessage(generatedWa.message);
    }
  }, [generatedWa, waManuallyEdited]);

  async function handleSaveSampleToVault(e: React.FormEvent) {
    e.preventDefault();
    const res = await saveToLocalVault({
      clientName,
      category,
      visibility,
      fileName,
      textContent: `CA Kiran K. Shinde & Co. Local Vault Record\nClient: ${clientName}\nCategory: ${category}\nVisibility: ${visibility}\nSaved: ${new Date().toISOString()}\n`,
    });
    setVaultResult(`Saved via ${res.mode}: ${res.savedPath || 'Office PC HDD Vault'}`);
  }

  async function handleQueueOdsWhatsAppReminder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSheet) return;
    setSendingWa(true);
    try {
      const res = await sendWhatsAppReminder(
        {
          clientName: selectedClient?.name || clientName.replace(/_/g, ' '),
          phone: selectedClient?.phone || '919811111111',
          taskName: selectedSheet.title,
        },
        {
          sheetId: selectedSheet.id,
          clientType,
          message: waManuallyEdited ? customWaMessage : undefined,
        }
      );
      setWaSendStatus(res.hostNote || `Prepared reminder via ${selectedSheet.sheetName}`);
    } finally {
      setSendingWa(false);
    }
  }

  return (
    <AppShell modeLabel={data?.mode || 'local_preview'} roleLabel={roleView} onRoleToggle={toggleRoleView} auth={auth}>
      {loading && <div className="rounded-2xl bg-white p-8 text-sm font-medium text-slate-600">Loading Local Vault &amp; ODS Connectors...</div>}
      {error && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      {data && (
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Electron Local Vault Download Hook */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div>
              <h1 className="inline-flex items-center gap-2 text-lg font-bold text-slate-900">
                <FolderDown className="h-5 w-5 text-blue-600" /> Office PC Local HDD Vault Hook (Admin Download)
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Saves downloaded documents directly into FY-organized office folders (`storage/clients/&lt;Client&gt;/&lt;FY&gt;/&lt;01..05&gt;/&lt;Working|Final_Shareable&gt;`) via Electron bridge (`:49752`) or local FS.
              </p>
            </div>

            <form onSubmit={handleSaveSampleToVault} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Client Folder</label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Category Subfolder</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="kyc">01_KYC_and_Certificates</option>
                    <option value="gst">02_GST_Documents</option>
                    <option value="tax">03_Income_Tax_and_Audit</option>
                    <option value="bank">04_Bank_Statements_and_Bills</option>
                    <option value="workPapers">05_CA_Employee_Work_Papers</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Working vs Final</label>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as 'working' | 'final')}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="working">Working (Internal Staff)</option>
                    <option value="final">Final_Shareable (Client Ready)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">File Name</label>
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                Save Document to FY Local Vault
              </button>
            </form>

            {vaultResult && (
              <div className="break-all rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
                {vaultResult}
              </div>
            )}

            <div className="border-t border-slate-100 pt-4">
              <h3 className="text-xs font-bold uppercase text-slate-500">Separate Client Upload Desk &amp; Intake Forms</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                <a
                  href="https://www.cakiran.co.in/portal/upload.html"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100"
                >
                  Client Upload Link (/portal/upload.html) <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={seedMeta.intake_forms.basic_details}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Basic Details MS Form <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={seedMeta.intake_forms.itr_checklist}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  ITR Checklist MS Form <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </section>

          {/* Single-Host WhatsApp Web QR Connector Interface */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div>
              <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-900">
                <QrCode className="h-5 w-5 text-emerald-600" /> Single-Host WhatsApp Web QR Connector
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Dispatch ODS document checklists automatically via office PC Python Playwright bot (`tally-connector/whatsapp_dispatcher.py`, singleton port 49751).
              </p>
            </div>

            <form onSubmit={handleQueueOdsWhatsAppReminder} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Select Client</label>
                  <select
                    value={selectedClient?.id || ''}
                    onChange={(e) => {
                      setSelectedClientId(e.target.value);
                      setWaManuallyEdited(false);
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    {(data?.clients || []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.phone || 'No Phone'})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">ODS Workflow Template (13 Sheets)</label>
                  <select
                    value={selectedSheet?.id || ''}
                    onChange={(e) => {
                      setSelectedSheetId(e.target.value);
                      setWaManuallyEdited(false);
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    {allOdsSheets.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.sheetName} ({s.clientDocumentsRequired.length} docs)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setClientType('regular');
                    setWaManuallyEdited(false);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    clientType === 'regular' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  Regular Client
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setClientType('new');
                    setWaManuallyEdited(false);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    clientType === 'new' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  New Client (Include KYC MS Form)
                </button>
                {waManuallyEdited && (
                  <button
                    type="button"
                    onClick={() => setWaManuallyEdited(false)}
                    className="ml-auto text-xs font-semibold text-blue-700 hover:underline"
                  >
                    Reset Draft
                  </button>
                )}
              </div>

              <textarea
                rows={8}
                value={customWaMessage}
                onChange={(e) => {
                  setCustomWaMessage(e.target.value);
                  setWaManuallyEdited(true);
                }}
                className="w-full rounded-xl border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-emerald-300"
              />

              <button
                type="submit"
                disabled={sendingWa}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                <Send className="h-4 w-4" /> {sendingWa ? 'Queuing...' : 'Queue ODS Reminder via Single-Host Bot'}
              </button>
            </form>

            {waSendStatus && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
                {waSendStatus}
              </div>
            )}
          </section>
        </div>

        {/* All 13 ODS Workflow Checklists Reference */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="inline-flex items-center gap-2 text-base font-bold text-slate-900">
                <BookOpenCheck className="h-5 w-5 text-blue-600" /> Master ODS Workflow Checklists (All 13 Sheets)
              </h2>
              <p className="text-xs text-slate-500">
                Imported from <code>Work_Flow_Process_and_Questions_updated_on_20_10_2021.ods</code> — click any card to load its client document request into the WhatsApp composer above.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {allOdsSheets.map((s) => (
              <div
                key={s.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                  selectedSheet?.id === s.id
                    ? 'border-emerald-500 bg-emerald-50/40'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-blue-700">
                      Sheet {s.sheetIndex + 1}
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 border border-slate-200">
                      {s.rawRowCount} rows
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-slate-900">{s.sheetName}</h3>
                  <p className="text-xs text-slate-500">{s.title}</p>
                  <p className="mt-2 text-[11px] font-medium text-slate-700">
                    {s.clientDocumentsRequired.length} client doc(s) • {s.closingDeliverables.length} closing deliverable(s)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSheetId(s.id);
                    setWaManuallyEdited(false);
                  }}
                  className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  Load into WA Composer
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
      )}
    </AppShell>
  );
}
