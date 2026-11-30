'use client';

import React, { useState } from 'react';
import { UserMinus, X } from 'lucide-react';
import type { EmployeeProfile } from '@/types/pms';

interface ReassignStaffModalProps {
  exitedEmployee: EmployeeProfile | null;
  activeEmployees: EmployeeProfile[];
  activeTaskCount: number;
  activeTemplateCount: number;
  onClose: () => void;
  onConfirmDisable: (payload: {
    exitedEmployeeId: string;
    replacementEmployeeId: string;
    exitDate: string;
  }) => Promise<void>;
}

export function ReassignStaffModal({
  exitedEmployee,
  activeEmployees,
  activeTaskCount,
  activeTemplateCount,
  onClose,
  onConfirmDisable,
}: ReassignStaffModalProps) {
  const candidates = activeEmployees.filter((e) => e.is_active && e.id !== exitedEmployee?.id);
  const [replacementId, setReplacementId] = useState<string>(candidates[0]?.id || '');
  const [exitDate, setExitDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!exitedEmployee) return null;

  const chosenId = replacementId || candidates[0]?.id || '';

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!exitedEmployee || !chosenId) {
      setError('Select an active replacement team member before disabling.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onConfirmDisable({
        exitedEmployeeId: exitedEmployee.id,
        replacementEmployeeId: chosenId,
        exitDate,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disable employee and transfer assignments');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <p className="inline-flex items-center gap-1 text-xs font-bold uppercase text-rose-700">
              <UserMinus className="h-3.5 w-3.5" /> Disable Staff &amp; Transfer Ownership
            </p>
            <h3 className="mt-0.5 text-lg font-bold text-slate-900">{exitedEmployee.name}</h3>
            <p className="text-xs text-slate-500">Staff profiles are disabled (never deleted) to preserve audit history.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="space-y-4 px-6 py-5">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            Reassigning will atomically update <strong>{activeTaskCount} active tasks</strong> AND{' '}
            <strong>{activeTemplateCount} recurring templates</strong> so future cycles never revert to exited staff.
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800">Exit Date</label>
            <input
              type="date"
              value={exitDate}
              onChange={(e) => setExitDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800">Transfer All Work To *</label>
            <select
              value={chosenId}
              onChange={(e) => setReplacementId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
              required
            >
              {candidates.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.designation || emp.role})
                </option>
              ))}
            </select>
          </div>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!chosenId || saving}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:bg-slate-300"
            >
              {saving ? 'Transferring...' : 'Disable & Transfer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
