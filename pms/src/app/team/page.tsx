'use client';

import React, { useState } from 'react';
import { Repeat, UserCheck, UserMinus } from 'lucide-react';
import { AppShell } from '@/components/pms/AppShell';
import { ReassignStaffModal } from '@/components/pms/ReassignStaffModal';
import { usePmsWorkspace } from '@/lib/usePmsWorkspace';
import type { EmployeeProfile } from '@/types/pms';

export default function TeamPage() {
  const { data, loading, error, roleView, auth, toggleRoleView, disableEmployee } = usePmsWorkspace();
  const [disableTarget, setDisableTarget] = useState<EmployeeProfile | null>(null);

  return (
    <AppShell modeLabel={data?.mode || 'local_preview'} roleLabel={roleView} onRoleToggle={toggleRoleView} auth={auth}>
      {loading && <div className="rounded-2xl bg-white p-8 text-sm text-slate-600">Loading Team &amp; Recurrence Templates...</div>}
      {error && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      {data && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h1 className="text-xl font-bold text-slate-900">Team Directory &amp; Exit Transfer Policy</h1>
            <p className="text-xs text-slate-500">
              Employees are never deleted. Disabling a member atomically transfers both active tasks and future recurring templates.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Staff Member</th>
                    <th className="px-4 py-3">Work Email / Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Active Tasks</th>
                    <th className="px-4 py-3">Recurring Templates</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.employees.map((emp) => {
                    const activeTasks = data.clientTasks.filter(
                      (t) => t.assignee_id === emp.id && t.status !== 'Completed'
                    ).length;
                    const activeTemplates = data.recurrenceTemplates.filter(
                      (r) => r.assignee_id === emp.id && r.is_active
                    ).length;
                    return (
                      <tr key={emp.id}>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          <div>{emp.name}</div>
                          <div className="text-[11px] font-normal text-slate-500">{emp.designation}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <div>{emp.work_email}</div>
                          <div className="uppercase text-[10px] font-semibold text-slate-500">{emp.role}</div>
                        </td>
                        <td className="px-4 py-3">
                          {emp.is_active ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                              <UserCheck className="h-3 w-3" /> Active
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                              Exited ({emp.exit_date || 'Disabled'})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">{activeTasks}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">{activeTemplates}</td>
                        <td className="px-4 py-3">
                          {emp.is_active && emp.role !== 'admin' ? (
                            <button
                              type="button"
                              onClick={() => setDisableTarget(emp)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <UserMinus className="h-3.5 w-3.5" /> Disable &amp; Reassign
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-900">
              <Repeat className="h-4 w-4 text-indigo-600" /> Persistent Recurrence Templates ({data.recurrenceTemplates.length})
            </h2>
            <p className="text-xs text-slate-500">
              Zero-approval scheduler creates next period engagements directly under these assignees.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Recurring Service</th>
                    <th className="px-4 py-3">Frequency</th>
                    <th className="px-4 py-3">Current Persistent Assignee</th>
                    <th className="px-4 py-3">Next Auto-Run</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recurrenceTemplates.map((tpl) => (
                    <tr key={tpl.id}>
                      <td className="px-4 py-3 font-bold text-slate-900">{tpl.client_name}</td>
                      <td className="px-4 py-3 text-slate-800">{tpl.task_name}</td>
                      <td className="px-4 py-3 capitalize font-semibold text-indigo-700">{tpl.frequency}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{tpl.assignee_name}</td>
                      <td className="px-4 py-3 font-mono text-slate-600">{tpl.next_run_date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <ReassignStaffModal
            exitedEmployee={disableTarget}
            activeEmployees={data.employees}
            activeTaskCount={
              disableTarget
                ? data.clientTasks.filter((t) => t.assignee_id === disableTarget.id && t.status !== 'Completed').length
                : 0
            }
            activeTemplateCount={
              disableTarget
                ? data.recurrenceTemplates.filter((r) => r.assignee_id === disableTarget.id && r.is_active).length
                : 0
            }
            onClose={() => setDisableTarget(null)}
            onConfirmDisable={disableEmployee}
          />
        </div>
      )}
    </AppShell>
  );
}
