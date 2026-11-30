'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Clock,
  Filter,
  Kanban,
  LayoutList,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  STATUS_COLORS,
  TASK_STATUSES,
  type ClientSummary,
  type ClientTaskItem,
  type EmployeeProfile,
  type RecurrenceFrequency,
  type SopStep,
  type TaskLogEntry,
  type TaskMaster,
  type TaskStatus,
} from '@/types/pms';
import { HelpSopDrawer } from './HelpSopDrawer';
import { ProgressUpdateModal } from './ProgressUpdateModal';

interface TaskBoardProps {
  tasks: ClientTaskItem[];
  tasksMaster: TaskMaster[];
  employees: EmployeeProfile[];
  clients: ClientSummary[];
  logsByTaskId: Record<string, TaskLogEntry[]>;
  role: 'admin' | 'employee';
  onUpdateProgress: (payload: {
    clientTaskId: string;
    status: TaskStatus;
    timeSpentMinutes: number;
    remark: string;
  }) => Promise<void>;
  onSaveSop: (taskMasterId: number, sopSteps: SopStep[]) => Promise<void>;
  onReassignTask: (clientTaskId: string, newAssigneeId: string) => Promise<void>;
  onUpdateFollowUpDate: (clientTaskId: string, dueDate: string) => Promise<{
    deepLinkUrl?: string;
    mode?: string;
    icsContent?: string;
  }>;
  onRunRecurringEngine: () => Promise<{ createdCount: number }>;
  onCreateEngagement: (payload: {
    clientId: string;
    taskMasterId: number;
    assigneeId: string;
    dueDate: string;
    makeRecurring: boolean;
    frequency?: RecurrenceFrequency;
  }) => Promise<void>;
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
}

export function TaskBoard({
  tasks,
  tasksMaster,
  employees,
  clients,
  logsByTaskId,
  role,
  onUpdateProgress,
  onSaveSop,
  onReassignTask,
  onUpdateFollowUpDate,
  onRunRecurringEngine,
  onCreateEngagement,
  onSendWhatsAppReminder,
}: TaskBoardProps) {
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [onlyUdin, setOnlyUdin] = useState(false);
  // Addition #2: Hide billing_status = 'billed' from default active board to stay clutter-free
  const [includeBilledHistory, setIncludeBilledHistory] = useState(false);
  const [includeLegacyCatalog, setIncludeLegacyCatalog] = useState(false);

  const [drawerTaskId, setDrawerTaskId] = useState<string | null>(null);
  const [progressTarget, setProgressTarget] = useState<{ task: ClientTaskItem; targetStatus?: TaskStatus } | null>(
    null
  );
  const [showNewModal, setShowNewModal] = useState(false);
  const [recurringBanner, setRecurringBanner] = useState<string | null>(null);
  const [runningCron, setRunningCron] = useState(false);

  // New Engagement form state
  const [newClientId, setNewClientId] = useState(clients[0]?.id || '');
  const [newTaskMasterId, setNewTaskMasterId] = useState<number>(132);
  const [newAssigneeId, setNewAssigneeId] = useState(employees[1]?.id || employees[0]?.id || '');
  const [newDueDate, setNewDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [newMakeRecurring, setNewMakeRecurring] = useState(false);

  const departments = useMemo(() => {
    const names = new Set<string>();
    tasksMaster.forEach((t) => names.add(t.department_name));
    return Array.from(names).sort();
  }, [tasksMaster]);

  const activeCatalogTasks = useMemo(
    () => tasksMaster.filter((t) => (includeLegacyCatalog ? true : t.is_active && !t.is_legacy_tax)),
    [tasksMaster, includeLegacyCatalog]
  );

  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (!includeBilledHistory && t.billing_status === 'billed') return false;
      if (!includeLegacyCatalog && t.is_legacy_tax) return false;
      if (deptFilter !== 'all' && t.department_name !== deptFilter) return false;
      if (assigneeFilter !== 'all' && t.assignee_id !== assigneeFilter) return false;
      if (onlyUdin && !t.udin_required) return false;
      if (q) {
        const hay = `${t.task_name} ${t.client_name} ${t.hsn_sac} ${t.assignee_name} ${t.latest_remark || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, search, deptFilter, assigneeFilter, onlyUdin, includeBilledHistory, includeLegacyCatalog]);

  const drawerTask = useMemo(
    () => (drawerTaskId ? tasks.find((t) => t.id === drawerTaskId) || null : null),
    [tasks, drawerTaskId]
  );

  const billedHiddenCount = useMemo(
    () => tasks.filter((t) => t.billing_status === 'billed').length,
    [tasks]
  );

  async function handleRunRecurring() {
    setRunningCron(true);
    try {
      const res = await onRunRecurringEngine();
      setRecurringBanner(
        res.createdCount > 0
          ? `Zero-Approval Recurring Engine activated ${res.createdCount} new engagement(s) directly to On Board.`
          : 'All due recurring templates are already activated up to today.'
      );
    } finally {
      setRunningCron(false);
    }
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    const tm = tasksMaster.find((x) => x.id === Number(newTaskMasterId));
    await onCreateEngagement({
      clientId: newClientId || clients[0]?.id || '',
      taskMasterId: Number(newTaskMasterId),
      assigneeId: newAssigneeId,
      dueDate: newDueDate,
      makeRecurring: Boolean(newMakeRecurring && tm?.is_recurring && tm?.frequency),
      frequency: tm?.frequency || undefined,
    });
    setShowNewModal(false);
  }

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Single-Task Compliance Board</h1>
            <p className="text-xs text-slate-500">
              1 Main Task per Engagement • Ordered SOPs live inside the Help/SOP Drawer • Billed tasks auto-hide by default ({billedHiddenCount} billed hidden)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunRecurring}
              disabled={runningCron}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${runningCron ? 'animate-spin' : ''}`} />
              Run Recurring Engine
            </button>
            {role === 'admin' && (
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" /> New Engagement
              </button>
            )}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                  viewMode === 'kanban' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                <Kanban className="h-3.5 w-3.5" /> 9-Stage Board
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                  viewMode === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" /> Table
              </button>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client, service, SAC, assignee, remark..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="all">All Assignees</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name} {!emp.is_active ? '(Exited)' : ''}
              </option>
            ))}
          </select>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={onlyUdin} onChange={(e) => setOnlyUdin(e.target.checked)} />
            UDIN Only
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={includeBilledHistory}
              onChange={(e) => setIncludeBilledHistory(e.target.checked)}
            />
            <Filter className="h-3 w-3" /> Show Billed History ({billedHiddenCount})
          </label>
        </div>

        {recurringBanner && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-900">
            {recurringBanner}
          </div>
        )}
      </div>

      {/* Kanban 9 Exact Statuses View */}
      {viewMode === 'kanban' ? (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {TASK_STATUSES.map((statusName) => {
            const columnTasks = visibleTasks.filter((t) => t.status === statusName);
            return (
              <div
                key={statusName}
                className="flex min-w-[295px] max-w-[310px] shrink-0 flex-col rounded-2xl border border-slate-200 bg-slate-100/70 p-3"
              >
                <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${STATUS_COLORS[statusName]}`}
                  >
                    {statusName}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-slate-600 shadow-2xs">
                    {columnTasks.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {columnTasks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300/80 px-3 py-6 text-center text-xs text-slate-400">
                      No tasks in {statusName}
                    </div>
                  ) : (
                    columnTasks.map((task) => (
                      <article
                        key={task.id}
                        className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs transition hover:border-blue-300 hover:shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                            SAC {task.hsn_sac}
                          </span>
                          <div className="flex items-center gap-1">
                            {task.udin_required && (
                              <span
                                title="UDIN Required"
                                className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800"
                              >
                                <ShieldAlert className="h-3 w-3" /> UDIN
                              </span>
                            )}
                            {task.billing_status === 'proforma' && (
                              <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-800">
                                Proforma
                              </span>
                            )}
                            {task.billing_status === 'billed' && (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                Billed
                              </span>
                            )}
                          </div>
                        </div>

                        <h4 className="mt-1 text-sm font-bold leading-snug text-slate-900">{task.task_name}</h4>
                        <p className="mt-0.5 text-xs font-semibold text-blue-700">{task.client_name}</p>

                        {task.latest_remark && (
                          <p className="mt-2 line-clamp-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                            {task.latest_remark}
                          </p>
                        )}

                        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1 font-medium">
                            <CalendarDays className="h-3.5 w-3.5" /> {task.due_date || 'Unscheduled'}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                            <Clock className="h-3.5 w-3.5" /> {task.time_spent_minutes}m
                          </span>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                          <select
                            aria-label={`Change status for ${task.task_name}`}
                            value={task.status}
                            onChange={(e) =>
                              setProgressTarget({ task, targetStatus: e.target.value as TaskStatus })
                            }
                            className="max-w-[148px] rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-800"
                          >
                            {TASK_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => setDrawerTaskId(task.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-800 hover:bg-blue-100"
                          >
                            <BookOpen className="h-3 w-3" /> Help / SOP ({task.sop_steps.length})
                          </button>
                        </div>

                        <div className="mt-1.5 text-[11px] text-slate-500">
                          Assignee: <strong className="text-slate-700">{task.assignee_name || 'Unassigned'}</strong>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Client &amp; Main Engagement</th>
                <th className="px-4 py-3">Department / SAC</th>
                <th className="px-4 py-3">Assignee</th>
                <th className="px-4 py-3">Status (Requires Time + Remark)</th>
                <th className="px-4 py-3">Time / Follow-up</th>
                <th className="px-4 py-3">Help / SOP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleTasks.map((task) => (
                <tr key={task.id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">{task.task_name}</div>
                    <div className="text-blue-700 font-medium">
                      {task.client_name} {task.period_label ? `• ${task.period_label}` : ''}
                    </div>
                    {task.latest_remark && <div className="mt-1 text-[11px] text-slate-500">{task.latest_remark}</div>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <div>{task.department_name}</div>
                    <div className="font-semibold text-slate-800">SAC {task.hsn_sac}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={task.assignee_id || ''}
                      onChange={(e) => onReassignTask(task.id, e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800"
                    >
                      <option value="">Unassigned</option>
                      {employees
                        .filter((e) => e.is_active)
                        .map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.name}
                          </option>
                        ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={task.status}
                      onChange={(e) => setProgressTarget({ task, targetStatus: e.target.value as TaskStatus })}
                      className={`rounded-lg border px-2 py-1 text-xs font-bold ${STATUS_COLORS[task.status]}`}
                    >
                      {TASK_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    <div className="font-bold">{task.time_spent_minutes} mins</div>
                    <div className="text-[11px] text-slate-500">{task.due_date || '—'}</div>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setDrawerTaskId(task.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100"
                    >
                      <BookOpen className="h-3.5 w-3.5" /> View SOP ({task.sop_steps.length})
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Help / Process SOP Slide-Over Drawer */}
      <HelpSopDrawer
        task={drawerTask}
        employees={employees}
        role={role}
        logs={drawerTask ? logsByTaskId[drawerTask.id] || [] : []}
        onClose={() => setDrawerTaskId(null)}
        onSaveSop={onSaveSop}
        onReassign={onReassignTask}
        onUpdateFollowUpDate={onUpdateFollowUpDate}
        onSendWhatsAppReminder={onSendWhatsAppReminder}
        onOpenProgressModal={(t) => setProgressTarget({ task: t })}
      />

      {/* Mandatory Time Spent + Remark Modal */}
      <ProgressUpdateModal
        task={progressTarget?.task || null}
        initialTargetStatus={progressTarget?.targetStatus}
        onClose={() => setProgressTarget(null)}
        onSubmit={onUpdateProgress}
      />

      {/* Create New Engagement Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900">Create Client Engagement (1 Main Task)</h3>
            <p className="text-xs text-slate-500">
              Select from {activeCatalogTasks.length} active services in `tasks_master`. SOP checklist attaches automatically.
            </p>
            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Client</label>
                <select
                  value={newClientId}
                  onChange={(e) => setNewClientId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Service (Tasks Master)</label>
                <select
                  value={newTaskMasterId}
                  onChange={(e) => setNewTaskMasterId(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {activeCatalogTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      #{t.id} {t.name} ({t.hsn_sac}) {t.is_recurring ? `[${t.frequency}]` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Assignee</label>
                  <select
                    value={newAssigneeId}
                    onChange={(e) => setNewAssigneeId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    {employees
                      .filter((e) => e.is_active)
                      .map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Due / Follow-Up Date</label>
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>
              {tasksMaster.find((x) => x.id === Number(newTaskMasterId))?.is_recurring && (
                <label className="flex items-center gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-900">
                  <input
                    type="checkbox"
                    checked={newMakeRecurring}
                    onChange={(e) => setNewMakeRecurring(e.target.checked)}
                  />
                  Register persistent Zero-Approval Recurrence Template ({tasksMaster.find((x) => x.id === Number(newTaskMasterId))?.frequency})
                </label>
              )}
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Create Engagement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
