'use client';

import React, { useEffect, useState } from 'react';
import { KeyRound, MailCheck, ShieldCheck, X } from 'lucide-react';
import type { InvoiceRecord } from '@/types/pms';

interface InvoiceSettlementModalProps {
  invoice: InvoiceRecord | null;
  action: 'mark_settled' | 'unmark' | 'edit_payment';
  onClose: () => void;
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

export function InvoiceSettlementModal({
  invoice,
  action,
  onClose,
  onRequestOtp,
  onConfirmOtp,
}: InvoiceSettlementModalProps) {
  const [challengeId, setChallengeId] = useState('');
  const [targetEmail, setTargetEmail] = useState('info@cakiran.co.in');
  const [devPreviewOtp, setDevPreviewOtp] = useState<string | undefined>(undefined);
  const [deliveryMode, setDeliveryMode] = useState<string>('');
  const [otpCode, setOtpCode] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI / QR');
  const [paymentRef, setPaymentRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (invoice) {
      setChallengeId('');
      setOtpCode('');
      setDevPreviewOtp(undefined);
      setDeliveryMode('');
      setPaymentMode(invoice.payment_mode || 'UPI / QR');
      setPaymentRef(invoice.payment_reference || '');
      setError(null);
    }
  }, [invoice, action]);

  if (!invoice) return null;

  async function handleSendOtp() {
    if (!invoice) return;
    setBusy(true);
    setError(null);
    try {
      const res = await onRequestOtp(invoice.id, action);
      setChallengeId(res.challengeId);
      setTargetEmail(res.targetEmail);
      setDeliveryMode(res.deliveryMode);
      setDevPreviewOtp(res.devPreviewOtp);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed sending settlement OTP');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!invoice || !challengeId || otpCode.trim().length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirmOtp({
        challengeId,
        otpCode: otpCode.trim(),
        invoiceId: invoice.id,
        action,
        paymentMode,
        paymentReference: paymentRef,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setBusy(false);
    }
  }

  const actionTitle =
    action === 'unmark'
      ? 'Unmark Settlement (Revert to Unpaid)'
      : action === 'edit_payment'
      ? 'Edit Payment Details'
      : 'Confirm Final Settlement';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <p className="inline-flex items-center gap-1 text-xs font-bold uppercase text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" /> OTP-Gated Settlement Control
            </p>
            <h3 className="mt-0.5 text-lg font-bold text-slate-900">{actionTitle}</h3>
            <p className="text-xs text-slate-500">
              {invoice.invoice_number || invoice.id} • {invoice.client_name} • ₹{Number(invoice.total || 0).toLocaleString('en-IN')}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleVerify} className="space-y-4 px-6 py-5">
          {action !== 'unmark' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Payment Mode</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  <option value="UPI / QR">UPI / QR</option>
                  <option value="NEFT / RTGS">NEFT / RTGS</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">UTR / Ref No.</label>
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="UTR / Cheque #"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>
          )}

          {!challengeId ? (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900">
              <p className="font-semibold">Common Mailbox Verification Required</p>
              <p className="mt-1 text-blue-800">
                A 6-digit OTP will be emailed exclusively to <strong>{targetEmail}</strong> to prevent accidental payment settlement.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={handleSendOtp}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
              >
                <MailCheck className="h-4 w-4" /> {busy ? 'Dispatching OTP...' : `Send 6-Digit OTP to ${targetEmail}`}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                OTP issued for <strong>{targetEmail}</strong> ({deliveryMode === 'smtp' ? 'Sent via info@ SMTP' : 'Local dev preview active'}).
                {devPreviewOtp && (
                  <div className="mt-1 font-mono text-sm font-bold text-emerald-950">
                    Dev Preview OTP: {devPreviewOtp}
                  </div>
                )}
              </div>

              <div>
                <label className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
                  <KeyRound className="h-3.5 w-3.5" /> Enter 6-Digit Email OTP
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-center font-mono text-lg font-bold tracking-[0.35em]"
                  required
                />
              </div>
            </div>
          )}

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!challengeId || otpCode.trim().length !== 6 || busy}
              className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:bg-slate-300"
            >
              {busy ? 'Verifying...' : 'Verify OTP & Confirm'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
