'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckSquare,
  ExternalLink,
  FileCheck2,
  ReceiptIndianRupee,
  ShieldCheck,
  Undo2,
} from 'lucide-react';
import { buildPayPortalUrl, computeInvoiceTotals } from '@/lib/gst';
import type {
  BillingEntity,
  ClientTaskItem,
  GstMode,
  InvoiceLineItem,
  InvoiceRecord,
  InvoiceType,
} from '@/types/pms';
import { InvoiceSettlementModal } from './InvoiceSettlementModal';

interface ReadyToBillBucketProps {
  tasks: ClientTaskItem[];
  billingEntities: BillingEntity[];
  invoices: InvoiceRecord[];
  onCreateInvoice: (payload: {
    invoiceType: InvoiceType;
    billingEntityId: string;
    clientId: string;
    lineItems: InvoiceLineItem[];
    gstMode: GstMode;
    convertFromProformaId?: string;
    pushToTally?: boolean;
  }) => Promise<void>;
  onRequestOtp: (invoiceId: string, action: 'mark_settled' | 'unmark' | 'edit_payment') => Promise<{
    challengeId: string;
    targetEmail: string;
    deliveryMode: string;
    devPreviewOtp?: string;
  }>;
  onConfirmOtp: (payload: {
    challengeId: string;
    otpCode: string;
    invoiceId: string;
    action: 'mark_settled' | 'unmark' | 'edit_payment';
    paymentMode?: string;
    paymentReference?: string;
  }) => Promise<void>;
}

export function ReadyToBillBucket({
  tasks,
  billingEntities,
  invoices,
  onCreateInvoice,
  onRequestOtp,
  onConfirmOtp,
}: ReadyToBillBucketProps) {
  const readyTasks = useMemo(
    () => tasks.filter((t) => t.status === 'Completed' && t.billing_status === 'unbilled'),
    [tasks]
  );

  const clientGroups = useMemo(() => {
    const groups = new Map<string, { clientId: string; clientName: string; tasks: ClientTaskItem[] }>();
    for (const t of readyTasks) {
      const existing = groups.get(t.client_id) || {
        clientId: t.client_id,
        clientName: t.client_name,
        tasks: [],
      };
      existing.tasks.push(t);
      groups.set(t.client_id, existing);
    }
    return Array.from(groups.values());
  }, [readyTasks]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [feeByTaskId, setFeeByTaskId] = useState<Record<string, string>>({});
  const [selectedEntityId, setSelectedEntityId] = useState<string>(
    billingEntities.find((e) => e.default)?.id || billingEntities[0]?.id || 'kks_gst'
  );
  const [gstSupplyType, setGstSupplyType] = useState<'cgst_sgst' | 'igst'>('cgst_sgst');
  const [pushToTally, setPushToTally] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [otpTarget, setOtpTarget] = useState<{
    invoice: InvoiceRecord;
    action: 'mark_settled' | 'unmark' | 'edit_payment';
  } | null>(null);

  const selectedTasks = useMemo(
    () => readyTasks.filter((t) => selectedIds.includes(t.id)),
    [readyTasks, selectedIds]
  );

  const activeClientId = selectedTasks[0]?.client_id || null;
  const selectedEntity = billingEntities.find((e) => e.id === selectedEntityId) || billingEntities[0];

  const draftLineItems: InvoiceLineItem[] = selectedTasks.map((t) => ({
    client_task_id: t.id,
    task_master_id: t.task_master_id,
    description: `${t.task_name}${t.period_label ? ` (${t.period_label})` : ''}`,
    hsn_sac: t.hsn_sac,
    amount: Number(feeByTaskId[t.id] || 2500),
  }));

  const gstSummary = computeInvoiceTotals(
    draftLineItems,
    selectedEntity || { gst_enabled: true, state_code: '27' },
    selectedEntity?.gst_enabled ? gstSupplyType : 'none'
  );

  function toggleTask(task: ClientTaskItem) {
    setError(null);
    if (selectedIds.includes(task.id)) {
      setSelectedIds(selectedIds.filter((id) => id !== task.id));
      return;
    }
    if (activeClientId && task.client_id !== activeClientId) {
      // Switching to another client resets selection so consolidated bill belongs to 1 client cleanly
      setSelectedIds([task.id]);
      return;
    }
    if (task.client_state_code && selectedEntity?.state_code) {
      setGstSupplyType(task.client_state_code === selectedEntity.state_code ? 'cgst_sgst' : 'igst');
    }
    setSelectedIds([...selectedIds, task.id]);
  }

  async function submitBill(invoiceType: InvoiceType) {
    if (!activeClientId || draftLineItems.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      await onCreateInvoice({
        invoiceType,
        billingEntityId: selectedEntityId,
        clientId: activeClientId,
        lineItems: draftLineItems,
        gstMode: selectedEntity?.gst_enabled ? gstSupplyType : 'none',
        pushToTally: invoiceType === 'final' ? pushToTally : false,
      });
      setSelectedIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed generating invoice');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top 2-Column Ready-to-Bill & Invoice Builder */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Completed Bucket */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Ready to Bill Bucket ({readyTasks.length})</h2>
              <p className="text-xs text-slate-500">
                Completed engagements awaiting billing. Select 1 or multiple tasks for a client to raise Proforma or Final Invoice.
              </p>
            </div>
          </div>

          {clientGroups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500">
              All completed tasks have already been billed.
            </div>
          ) : (
            <div className="space-y-4">
              {clientGroups.map((group) => (
                <div key={group.clientId} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">{group.clientName}</h3>
                    <span className="text-xs font-semibold text-slate-500">{group.tasks.length} completed</span>
                  </div>
                  <div className="space-y-2">
                    {group.tasks.map((task) => {
                      const checked = selectedIds.includes(task.id);
                      return (
                        <div
                          key={task.id}
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-3 py-2.5 ${
                            checked ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200'
                          }`}
                        >
                          <label className="flex flex-1 cursor-pointer items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTask(task)}
                              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
                            />
                            <div>
                              <div className="text-sm font-semibold text-slate-900">{task.task_name}</div>
                              <div className="text-xs text-slate-500">
                                SAC <strong className="text-slate-700">{task.hsn_sac}</strong> •{' '}
                                {task.period_label || 'One-Time'} • {task.time_spent_minutes}m logged
                              </div>
                            </div>
                          </label>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-slate-500">₹</span>
                            <input
                              type="number"
                              min={0}
                              value={feeByTaskId[task.id] ?? '2500'}
                              onChange={(e) =>
                                setFeeByTaskId({ ...feeByTaskId, [task.id]: e.target.value })
                              }
                              className="w-24 rounded-lg border border-slate-300 px-2.5 py-1 text-right text-xs font-bold text-slate-900"
                              aria-label={`Fee for ${task.task_name}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Multi-Entity Billing Composer */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-blue-700">Separate Prefix Counters</p>
            <h2 className="text-lg font-bold text-slate-900">Multi-Entity Invoice Composer</h2>
            <p className="text-xs text-slate-500">
              Select Billing Entity (`KKS` GST 18% vs `SA` Non-GST vs `KS` Non-GST) — sequences never mix.
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase text-slate-500">Billing Entity Profile</label>
            <div className="grid gap-2">
              {billingEntities.map((entity) => {
                const active = entity.id === selectedEntityId;
                return (
                  <button
                    key={entity.id}
                    type="button"
                    onClick={() => setSelectedEntityId(entity.id)}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                      active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold">{entity.name}</div>
                      <div className={`text-[11px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                        Series Prefix: <strong>{entity.prefix}</strong>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        entity.gst_enabled
                          ? active
                            ? 'bg-emerald-500 text-white'
                            : 'bg-emerald-100 text-emerald-800'
                          : active
                          ? 'bg-slate-700 text-slate-200'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {entity.gst_enabled ? 'GST 18%' : 'Non-GST'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedEntity?.gst_enabled && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-slate-700">GST Supply Mode</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setGstSupplyType('cgst_sgst')}
                  className={`rounded-lg px-2.5 py-1 font-bold ${
                    gstSupplyType === 'cgst_sgst' ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  9% CGST + 9% SGST
                </button>
                <button
                  type="button"
                  onClick={() => setGstSupplyType('igst')}
                  className={`rounded-lg px-2.5 py-1 font-bold ${
                    gstSupplyType === 'igst' ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  18% IGST
                </button>
              </div>
            </div>
          )}

          {/* Live Summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <div className="flex justify-between py-1 text-slate-600">
              <span>Selected Engagements ({selectedTasks.length})</span>
              <span className="font-bold text-slate-900">₹{gstSummary.subtotal.toLocaleString('en-IN')}</span>
            </div>
            {gstSummary.gstMode === 'cgst_sgst' && (
              <>
                <div className="flex justify-between py-1 text-slate-600">
                  <span>CGST @ 9%</span>
                  <span>₹{gstSummary.cgst.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-600">
                  <span>SGST @ 9%</span>
                  <span>₹{gstSummary.sgst.toLocaleString('en-IN')}</span>
                </div>
              </>
            )}
            {gstSummary.gstMode === 'igst' && (
              <div className="flex justify-between py-1 text-slate-600">
                <span>IGST @ 18%</span>
                <span>₹{gstSummary.igst.toLocaleString('en-IN')}</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
              <span>Total Invoice Amount</span>
              <span>₹{gstSummary.total.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={pushToTally} onChange={(e) => setPushToTally(e.target.checked)} />
            Auto-queue Sales Voucher for TallyPrime (:9000) on Final Invoice
          </label>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={selectedTasks.length === 0 || submitting}
              onClick={() => submitBill('proforma')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-purple-600 bg-purple-50 px-3 py-2.5 text-xs font-bold text-purple-800 hover:bg-purple-100 disabled:opacity-40"
            >
              <CheckSquare className="h-4 w-4" /> Issue Proforma
            </button>
            <button
              type="button"
              disabled={selectedTasks.length === 0 || submitting}
              onClick={() => submitBill('final')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:bg-slate-300"
            >
              <ReceiptIndianRupee className="h-4 w-4" /> Issue Final Invoice
            </button>
          </div>
        </section>
      </div>

      {/* Invoices & OTP Settlement Ledger (includes billed tasks visibility) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Proforma &amp; Final Invoice Ledger ({invoices.length})</h2>
            <p className="text-xs text-slate-500">
              Billed completed engagements appear here cleanly. Settlements require 6-digit OTP verification sent to info@.
            </p>
          </div>
        </div>

        {invoices.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-500">
            Select completed tasks above to generate your first Proforma or Final Invoice.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Invoice #</th>
                  <th className="px-3 py-2.5">Entity / Tax Mode</th>
                  <th className="px-3 py-2.5">Client &amp; Billed Tasks</th>
                  <th className="px-3 py-2.5">Breakdown</th>
                  <th className="px-3 py-2.5">Settlement Status</th>
                  <th className="px-3 py-2.5">Actions (OTP Gated)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => {
                  const payUrl = buildPayPortalUrl({
                    invoiceNumber: inv.invoice_number || inv.id,
                    amount: inv.total,
                    clientName: inv.client_name,
                    description: inv.service,
                  });
                  return (
                    <tr key={inv.id}>
                      <td className="px-3 py-3 font-mono font-bold text-slate-900">
                        <div>{inv.invoice_number || inv.id}</div>
                        <span
                          className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-sans uppercase ${
                            inv.invoice_type === 'proforma'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {inv.invoice_type}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-slate-900">{inv.billing_entity_name}</div>
                        <div className="text-[11px] text-slate-500">
                          {inv.gst_mode === 'none'
                            ? 'Non-GST'
                            : inv.gst_mode === 'igst'
                            ? '18% IGST'
                            : '9% CGST + 9% SGST'}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-bold text-slate-900">{inv.client_name}</div>
                        <div className="max-w-xs text-[11px] text-slate-500">{inv.service}</div>
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-900">
                        <div>Total: ₹{Number(inv.total).toLocaleString('en-IN')}</div>
                        {inv.gst_mode !== 'none' && (
                          <div className="text-[11px] font-normal text-slate-500">
                            Base ₹{inv.subtotal} • Tax ₹{(inv.cgst + inv.sgst + inv.igst).toFixed(2)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        {inv.settlement_status === 'settled' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                            <ShieldCheck className="h-3.5 w-3.5" /> Settled ({inv.payment_mode || 'Paid'})
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                            {inv.status}
                          </span>
                        )}
                        {inv.payment_reference && (
                          <div className="mt-1 text-[10px] text-slate-500">Ref: {inv.payment_reference}</div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {inv.invoice_type === 'proforma' && inv.status !== 'Converted to Final' && (
                            <button
                              type="button"
                              onClick={() =>
                                onCreateInvoice({
                                  invoiceType: 'final',
                                  billingEntityId: inv.billing_entity_id || 'kks_gst',
                                  clientId: inv.client_id || '',
                                  lineItems: inv.line_items,
                                  gstMode: inv.gst_mode,
                                  convertFromProformaId: inv.id,
                                  pushToTally,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
                            >
                              <ArrowRightLeft className="h-3 w-3" /> Convert to Final
                            </button>
                          )}

                          {inv.settlement_status !== 'settled' ? (
                            <button
                              type="button"
                              onClick={() => setOtpTarget({ invoice: inv, action: 'mark_settled' })}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                            >
                              <FileCheck2 className="h-3 w-3" /> Mark Settled (OTP)
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setOtpTarget({ invoice: inv, action: 'edit_payment' })}
                                className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                              >
                                Edit Payment (OTP)
                              </button>
                              <button
                                type="button"
                                onClick={() => setOtpTarget({ invoice: inv, action: 'unmark' })}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                              >
                                <Undo2 className="h-3 w-3" /> Unmark (OTP)
                              </button>
                            </>
                          )}

                          <a
                            href={payUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                          >
                            UPI Pay <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <InvoiceSettlementModal
        invoice={otpTarget?.invoice || null}
        action={otpTarget?.action || 'mark_settled'}
        onClose={() => setOtpTarget(null)}
        onRequestOtp={onRequestOtp}
        onConfirmOtp={onConfirmOtp}
      />
    </div>
  );
}
