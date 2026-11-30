'use client';

import React, { useEffect, useState } from 'react';
import { Clock, MessageSquareWarning, X } from 'lucide-react';
import { TASK_STATUSES, TIME_PRESETS_MINUTES, type ClientTaskItem, type TaskStatus } from '@/types/pms';

interface ProgressUpdateModalProps {
  task: ClientTaskItem | null;
  initialTargetStatus?: TaskStatus;
  onClose: () => void;
  onSubmit: (payload: {
    clientTaskId: string;
    status: TaskStatus;
    timeSpentMinutes: number;
    remark: string;
  }) => Promise<void>;
}

export function ProgressUpdateModal({
  task,
  initialTargetStatus,
  onClose,
  onSubmit,
}: ProgressUpdateModalProps) {
  const [status, setStatus] = useState<TaskStatus>(initialTargetStatus || task?.status || 'In Process');
  const [selectedPreset, setSelectedPreset] = useState<number | 'custom'>(15);
  const [customMinutes, setCustomMinutes] = useState<string>('20');
  const [remark, setRemark] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (task) {
      setStatus(initialTargetStatus || task.status);
      setSelectedPreset(15);
      setRemark('');
      setError(null);
    }
  }, [task, initialTargetStatus]);

  if (!task) return null;

  const effectiveMinutes = selectedPreset === 'custom' ? Number(customMinutes) : selectedPreset;
  const trimmedRemark = remark.trim();
  const isValid = Number.isFinite(effectiveMinutes) && effectiveMinutes > 0 && trimmedRemark.length > 0;

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!task) return;
    if (!isValid) {
      setError('Please enter Time Spent (> 0 min) AND a mandatory stage Remark before saving.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        clientTaskId: task.id,
        status,
        timeSpentMinutes: Math.round(effectiveMinutes),
        remark: trimmedRemark,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log task update');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Log Time Spent and Stage Remark"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Mandatory Progress Log</p>
            <h3 className="mt-0.5 text-lg font-bold text-slate-900">{task.task_name}</h3>
            <p className="text-xs text-slate-500">
              {task.client_name} {task.period_label ? `• ${task.period_label}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-5 px-6 py-5">
          <div>
            <label htmlFor="progress-status-select" className="block text-sm font-semibold text-slate-800">
              Engagement Status
            </label>
            <select
              id="progress-status-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {TASK_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                <Clock className="h-4 w-4 text-blue-600" /> Time Spent (No Live Timer) *
              </span>
              <span className="text-xs text-slate-500">Total so far: {task.time_spent_minutes} mins</span>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-2">
              {TIME_PRESETS_MINUTES.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setSelectedPreset(mins)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    selectedPreset === mins
                      ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {mins === 60 ? '1 hr' : `${mins}m`}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedPreset('custom')}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  selectedPreset === 'custom'
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                }`}
              >
                Custom
              </button>
            </div>
            {selectedPreset === 'custom' && (
              <div className="mt-2.5 flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(e.target.value)}
                  className="w-32 rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                  placeholder="Minutes"
                />
                <span className="text-xs text-slate-500">minutes worked in this session</span>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="progress-remark-input" className="block text-sm font-semibold text-slate-800">
              Mandatory Work / Stage Remark *
            </label>
            <textarea
              id="progress-remark-input"
              rows={3}
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="e.g., Reconciled GSTR-2B with Tally purchase register; waiting for missing bank PDF from client..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              required
            />
            {!trimmedRemark && (
              <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                <MessageSquareWarning className="h-3.5 w-3.5" /> Saving is blocked until a stage remark is entered.
              </p>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValid || saving}
              className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {saving ? 'Saving Log...' : `Save (${effectiveMinutes || 0}m)`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
