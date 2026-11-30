'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  FileText,
  ListChecks,
  Lock,
  MessageSquare,
  Pencil,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import seedMeta from '@/data/finsync_master_seed.json';
import {
  buildWhatsAppChecklistMessage,
  getAllOdsWorkflowSheets,
  getOdsWorkflowSheetById,
  resolveOdsWorkflowId,
} from '@/lib/ods-workflows';
import type { ClientTaskItem, EmployeeProfile, SopStep, TaskLogEntry } from '@/types/pms';

interface HelpSopDrawerProps {
  task: ClientTaskItem | null;
  employees: EmployeeProfile[];
  role: 'admin' | 'employee';
  logs: TaskLogEntry[];
  onClose: () => void;
  onSaveSop: (taskMasterId: number, sopSteps: SopStep[]) => Promise<void>;
  onReassign: (clientTaskId: string, newAssigneeId: string) => Promise<void>;
  onUpdateFollowUpDate: (clientTaskId: string, dueDate: string) => Promise<{
    deepLinkUrl?: string;
    mode?: string;
    icsContent?: string;
  }>;
  onSendWhatsAppReminder: (
    task: ClientTaskItem,
    options?: {
      sheetId?: string;
      clientType?: 'regular' | 'new';
      customItems?: string[];
      message?: string;
    }
  ) => Promise<{
    message?: string;
    hostNote?: string;
    matchedOdsSheet?: { id: string; sheetName: string; title: string };
  } | void>;
  onOpenProgressModal: (task: ClientTaskItem) => void;
}

export function HelpSopDrawer({
  task,
  employees,
  role,
  logs,
  onClose,
  onSaveSop,
  onReassign,
  onUpdateFollowUpDate,
  onSendWhatsAppReminder,
  onOpenProgressModal,
}: HelpSopDrawerProps) {
  const [activeTab, setActiveTab] = useState<'sop' | 'ods'>('sop');
  const [editingSop, setEditingSop] = useState(false);
  const [draftSteps, setDraftSteps] = useState<SopStep[]>([]);
  const [savingSop, setSavingSop] = useState(false);
  const [dueDateDraft, setDueDateDraft] = useState('');
  const [gcalStatus, setGcalStatus] = useState<{ deepLinkUrl?: string; mode?: string } | null>(null);
  const [waSentMessage, setWaSentMessage] = useState<string | null>(null);
  const [sendingWa, setSendingWa] = useState(false);

  // ODS Workflow Playbook & Client Data Reminder state
  const allOdsSheets = useMemo(() => getAllOdsWorkflowSheets(), []);
  const [clientType, setClientType] = useState<'regular' | 'new'>('regular');
  const [selectedSheetId, setSelectedSheetId] = useState<string>('gst_1_and_3b');
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});
  const [waDraft, setWaDraft] = useState<string>('');
  const [waEditedManually, setWaEditedManually] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<number, boolean>>({ 0: true, 1: true });

  const taskId = task?.id;
  const taskMasterId = task?.task_master_id;
  const taskName = task?.task_name;
  const departmentName = task?.department_name;

  useEffect(() => {
    if (task) {
      setDraftSteps((task.sop_steps || []).map((s, i) => ({ order: i + 1, step: s.step })));
      setDueDateDraft(task.due_date || '');
      setEditingSop(false);
      setGcalStatus(null);
      setWaSentMessage(null);
      setActiveTab('sop');
      setClientType('regular');
      const matchedId = resolveOdsWorkflowId({
        taskName: task.task_name,
        departmentName: task.department_name,
        taskMasterId: task.task_master_id,
        clientType: 'regular',
      });
      setSelectedSheetId(matchedId);
      setWaEditedManually(false);
      setExpandedSections({ 0: true, 1: true, 2: true });
    }
  }, [taskId, taskMasterId, taskName, departmentName, task]);

  const activeOdsSheet = useMemo(
    () => getOdsWorkflowSheetById(selectedSheetId) || allOdsSheets[0],
    [selectedSheetId, allOdsSheets]
  );

  // Reset pending document checkboxes whenever selected ODS sheet changes
  useEffect(() => {
    if (!activeOdsSheet) return;
    const next: Record<string, boolean> = {};
    for (const doc of activeOdsSheet.clientDocumentsRequired) {
      next[doc] = true;
    }
    setCheckedDocs(next);
    setWaEditedManually(false);
  }, [activeOdsSheet]);

  const pendingDocItems = useMemo(() => {
    if (!activeOdsSheet) return [];
    const selected = activeOdsSheet.clientDocumentsRequired.filter((doc) => checkedDocs[doc]);
    return selected.length > 0 ? selected : activeOdsSheet.clientDocumentsRequired;
  }, [activeOdsSheet, checkedDocs]);

  const autoBuiltWa = useMemo(() => {
    if (!task || !activeOdsSheet) return null;
    const uploadUrl = `https://www.cakiran.co.in/portal/upload.html?client=${encodeURIComponent(task.client_name)}`;
    return buildWhatsAppChecklistMessage({
      clientName: task.client_name,
      taskName: task.task_name,
      departmentName: task.department_name,
      taskMasterId: task.task_master_id,
      sheetId: activeOdsSheet.id,
      dueDate: dueDateDraft || task.due_date,
      periodLabel: task.period_label,
      uploadUrl,
      clientType,
      customItems: pendingDocItems,
    });
  }, [task, activeOdsSheet, dueDateDraft, clientType, pendingDocItems]);

  useEffect(() => {
    if (autoBuiltWa && !waEditedManually) {
      setWaDraft(autoBuiltWa.message);
    }
  }, [autoBuiltWa, waEditedManually]);

  if (!task) return null;

  const isAdmin = role === 'admin';
  const activeEmployees = employees.filter((e) => e.is_active);

  function moveStep(index: number, delta: -1 | 1) {
    const next = [...draftSteps];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setDraftSteps(next.map((item, idx) => ({ order: idx + 1, step: item.step })));
  }

  async function handleSaveSopSteps() {
    if (!task || !isAdmin) return;
    const cleaned = draftSteps
      .map((s) => s.step.trim())
      .filter(Boolean)
      .map((step, idx) => ({ order: idx + 1, step }));
    setSavingSop(true);
    try {
      await onSaveSop(task.task_master_id, cleaned);
      setEditingSop(false);
    } finally {
      setSavingSop(false);
    }
  }

  async function handleSaveDateAndSync() {
    if (!task || !dueDateDraft) return;
    const res = await onUpdateFollowUpDate(task.id, dueDateDraft);
    setGcalStatus({ deepLinkUrl: res.deepLinkUrl, mode: res.mode });
  }

  async function handleWhatsAppTrigger() {
    if (!task) return;
    setSendingWa(true);
    try {
      const res = await onSendWhatsAppReminder(task, {
        sheetId: activeOdsSheet?.id,
        clientType,
        customItems: pendingDocItems,
        message: waEditedManually ? waDraft : undefined,
      });
      setWaSentMessage(
        res?.hostNote ||
          `Queued WhatsApp data reminder (${activeOdsSheet?.sheetName || 'ODS'}) for Single-Host QR Bot.`
      );
    } finally {
      setSendingWa(false);
    }
  }

  async function handleCopyReminder() {
    if (!waDraft) return;
    try {
      await navigator.clipboard.writeText(waDraft);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked in non-HTTPS iframe
    }
  }

  function handleClientTypeSwitch(nextType: 'regular' | 'new') {
    if (!task) return;
    setClientType(nextType);
    if (nextType === 'new' && (selectedSheetId === 'total_task_list_rc' || !activeOdsSheet)) {
      setSelectedSheetId('total_task_list_nc');
    } else if (nextType === 'regular' && selectedSheetId === 'total_task_list_nc') {
      setSelectedSheetId('total_task_list_rc');
    }
    setWaEditedManually(false);
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-xs" role="dialog" aria-modal="true">
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-800">
                <BookOpenCheck className="h-3.5 w-3.5" /> Help / Process SOP
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                SAC {task.hsn_sac}
              </span>
              {activeOdsSheet && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  ODS: {activeOdsSheet.sheetName}
                </span>
              )}
              {task.udin_required && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                  <ShieldAlert className="h-3.5 w-3.5" /> UDIN Mandatory
                </span>
              )}
              {task.is_recurring && task.frequency && (
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-800">
                  {task.frequency} Recurring
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-slate-900">{task.task_name}</h2>
            <p className="text-xs text-slate-500">
              {task.client_name} • {task.department_name} {task.period_label ? `• ${task.period_label}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close SOP drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drawer Sub-Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-6 py-2">
          <button
            type="button"
            onClick={() => setActiveTab('sop')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              activeTab === 'sop'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" /> Core SOP &amp; WA Reminder
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ods')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              activeTab === 'ods'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <FileText className="h-3.5 w-3.5" /> 13 ODS Workflow Playbooks ({activeOdsSheet?.rawRowCount || 0} rows)
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Engagement Control Strip (1 Main Task - Assignee + Follow-Up Date + Progress Trigger) */}
          <section className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Persistent Assignee
              </label>
              <select
                value={task.assignee_id || ''}
                onChange={(e) => onReassign(task.id, e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
              >
                <option value="">Unassigned</option>
                {activeEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
              {task.recurrence_template_id && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Updates both this task and future recurring template cycles.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Follow-Up / Due Date (Google Calendar)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="date"
                  value={dueDateDraft}
                  onChange={(e) => setDueDateDraft(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
                <button
                  type="button"
                  onClick={handleSaveDateAndSync}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Calendar className="h-3.5 w-3.5" /> Sync
                </button>
              </div>
              {gcalStatus?.deepLinkUrl && (
                <a
                  href={gcalStatus.deepLinkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                >
                  Open in Google Calendar ({gcalStatus.mode === 'google_api' ? 'Synced' : '.ics fallback'})
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 sm:col-span-2">
              <div className="text-xs text-slate-600">
                Status: <strong className="text-slate-900">{task.status}</strong> • Total Time:{' '}
                <strong className="text-slate-900">{task.time_spent_minutes} mins</strong>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={sendingWa}
                  onClick={handleWhatsAppTrigger}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" /> {sendingWa ? 'Queuing...' : 'Queue WA Reminder'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenProgressModal(task)}
                  className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Update Status / Log Time
                </button>
              </div>
            </div>
            {waSentMessage && (
              <div className="rounded-xl bg-emerald-100 px-3 py-2 text-xs font-semibold text-emerald-900 sm:col-span-2">
                {waSentMessage}
              </div>
            )}
          </section>

          {activeTab === 'sop' ? (
            <>
              {/* Standardized Process SOP Panel */}
              <section className="rounded-2xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Standard Process SOP ({task.sop_steps.length} Steps)</h3>
                    <p className="text-xs text-slate-500">
                      Embedded checklist for execution guidance — never clutters the board with sub-tasks.
                    </p>
                  </div>
                  {isAdmin ? (
                    editingSop ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingSop(false)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingSop}
                          onClick={handleSaveSopSteps}
                          className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          {savingSop ? 'Saving...' : 'Save SOP'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingSop(true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit SOP (Admin)
                      </button>
                    )
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                      <Lock className="h-3 w-3" /> Read-Only for Staff
                    </span>
                  )}
                </div>

                {!editingSop ? (
                  <ol className="space-y-2">
                    {task.sop_steps.map((s) => (
                      <li
                        key={s.order}
                        className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-800"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                          {s.order}
                        </span>
                        <span className="pt-0.5 leading-snug">{s.step}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <div className="space-y-2">
                    {draftSteps.map((s, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="w-6 text-center text-xs font-bold text-slate-500">{idx + 1}.</span>
                        <input
                          type="text"
                          value={s.step}
                          onChange={(e) => {
                            const next = [...draftSteps];
                            next[idx] = { ...next[idx], step: e.target.value };
                            setDraftSteps(next);
                          }}
                          className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => moveStep(idx, -1)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100"
                          aria-label="Move step up"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStep(idx, 1)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100"
                          aria-label="Move step down"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftSteps(
                              draftSteps.filter((_, i) => i !== idx).map((item, n) => ({ order: n + 1, step: item.step }))
                            )
                          }
                          className="rounded p-1 text-red-500 hover:bg-red-50"
                          aria-label="Delete step"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setDraftSteps([...draftSteps, { order: draftSteps.length + 1, step: '' }])}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add SOP Step
                    </button>
                  </div>
                )}

                {/* Intake Forms & Client Portal Shortcuts */}
                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <a
                    href={seedMeta.intake_forms.basic_details}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    MS Form: Basic KYC Details <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={seedMeta.intake_forms.itr_checklist}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    MS Form: ITR Checklist <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </section>

              {/* ODS Client Data Collection Checklist & WhatsApp Reminder Template */}
              {activeOdsSheet && (
                <section className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                        <MessageSquare className="h-4 w-4 text-emerald-700" />
                        Client Documents &amp; WhatsApp Reminder ({activeOdsSheet.sheetName})
                      </h3>
                      <p className="text-xs text-slate-500">
                        Check off pending documents to build a tailored reminder for {task.client_name}.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleClientTypeSwitch('regular')}
                        className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                          clientType === 'regular' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 border border-slate-200'
                        }`}
                      >
                        Regular Client
                      </button>
                      <button
                        type="button"
                        onClick={() => handleClientTypeSwitch('new')}
                        className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                          clientType === 'new' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 border border-slate-200'
                        }`}
                      >
                        New Client (+KYC Form)
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {activeOdsSheet.clientDocumentsRequired.map((doc) => (
                      <label
                        key={doc}
                        className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 hover:border-emerald-300"
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5 rounded border-slate-300 text-emerald-600"
                          checked={Boolean(checkedDocs[doc])}
                          onChange={(e) => {
                            setCheckedDocs((prev) => ({ ...prev, [doc]: e.target.checked }));
                            setWaEditedManually(false);
                          }}
                        />
                        <span>{doc}</span>
                      </label>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                      <span>WhatsApp Reminder Draft (Editable before sending)</span>
                      <div className="flex items-center gap-2">
                        {waEditedManually && (
                          <button
                            type="button"
                            onClick={() => setWaEditedManually(false)}
                            className="text-[11px] font-semibold text-blue-700 hover:underline"
                          >
                            Reset to ODS Template
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleCopyReminder}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Copy className="h-3 w-3" /> {copiedMsg ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={6}
                      value={waDraft}
                      onChange={(e) => {
                        setWaDraft(e.target.value);
                        setWaEditedManually(true);
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs leading-relaxed text-slate-800"
                    />
                  </div>
                </section>
              )}

              {/* Append-Only Stage Remark & Time History */}
              <section>
                <h3 className="mb-2 text-sm font-bold text-slate-900">Append-Only Work &amp; Audit History ({logs.length})</h3>
                {logs.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 px-4 py-4 text-xs text-slate-500">
                    No time logs recorded yet. Updating status will prompt for Time Spent + Remark.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {logs.map((entry) => (
                      <div key={entry.id} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            {entry.status}
                          </span>
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
                            +{entry.time_spent_minutes} mins
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-slate-700">{entry.remark}</p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {entry.actor_name || 'Team Member'} • {new Date(entry.created_at).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : (
            /* Tab 2: Full 13-Sheet ODS Playbook Explorer */
            <section className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500">
                  Switch Across All 13 ODS Workflow Sheets
                </label>
                <select
                  value={selectedSheetId}
                  onChange={(e) => {
                    setSelectedSheetId(e.target.value);
                    setExpandedSections({ 0: true, 1: true, 2: true });
                  }}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
                >
                  {allOdsSheets.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.sheetIndex + 1}/13] {s.sheetName} — {s.title} ({s.rawRowCount} rows)
                    </option>
                  ))}
                </select>
                {activeOdsSheet?.note && (
                  <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    {activeOdsSheet.note}
                  </p>
                )}
              </div>

              {activeOdsSheet && (
                <>
                  {/* Portal URLs & Closing Deliverables */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-slate-200 p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        Closing Deliverables (Email to Client)
                      </h4>
                      {activeOdsSheet.closingDeliverables.length === 0 ? (
                        <p className="mt-2 text-xs text-slate-500">None listed on this sheet.</p>
                      ) : (
                        <ul className="mt-2 space-y-1 text-xs text-slate-700">
                          {activeOdsSheet.closingDeliverables.map((d) => (
                            <li key={d} className="flex items-start gap-1.5">
                              <span className="text-emerald-600">•</span>
                              <span>{d}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="rounded-2xl border border-slate-200 p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        Portals &amp; Firm Controls
                      </h4>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {activeOdsSheet.portalUrls.map((url) => (
                          <a
                            key={url}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
                          >
                            {url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 28)}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ))}
                      </div>
                      {activeOdsSheet.internalControls.length > 0 && (
                        <ul className="mt-2.5 space-y-1 text-[11px] text-slate-600">
                          {activeOdsSheet.internalControls.slice(0, 4).map((ctrl) => (
                            <li key={ctrl}>• {ctrl}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* Full Hierarchical ODS Workflow Tree */}
                  <div className="space-y-2">
                    {activeOdsSheet.sections.map((section, idx) => {
                      const isOpen = expandedSections[idx] ?? true;
                      return (
                        <div key={`${section.title}-${idx}`} className="rounded-2xl border border-slate-200 bg-white">
                          <button
                            type="button"
                            onClick={() => setExpandedSections((prev) => ({ ...prev, [idx]: !isOpen }))}
                            className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-bold text-slate-900 hover:bg-slate-50"
                          >
                            <span>
                              {idx + 1}. {section.title} ({section.items.length})
                            </span>
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4 text-slate-400" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-slate-400" />
                            )}
                          </button>
                          {isOpen && section.items.length > 0 && (
                            <ul className="space-y-1 border-t border-slate-100 px-4 py-2.5 text-xs text-slate-700">
                              {section.items.map((item, itemIdx) => {
                                const indentClass =
                                  item.level >= 4 ? 'pl-8 text-slate-600' : item.level === 3 ? 'pl-4 text-slate-700' : '';
                                return (
                                  <li key={itemIdx} className={`flex items-start gap-2 leading-snug ${indentClass}`}>
                                    <span className="mt-0.5 text-slate-400">{item.level >= 3 ? '–' : '•'}</span>
                                    {item.text.startsWith('http') ? (
                                      <a
                                        href={item.text}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="break-all font-semibold text-blue-700 hover:underline"
                                      >
                                        {item.text}
                                      </a>
                                    ) : (
                                      <span>{item.text}</span>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
