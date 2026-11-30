'use client';

import React from 'react';
import { AppShell } from '@/components/pms/AppShell';
import { TaskBoard } from '@/components/pms/TaskBoard';
import { usePmsWorkspace } from '@/lib/usePmsWorkspace';

export default function TasksPage() {
  const {
    data,
    loading,
    error,
    roleView,
    auth,
    toggleRoleView,
    updateProgress,
    saveSop,
    reassignTask,
    updateFollowUpDate,
    runRecurringEngine,
    createEngagement,
    sendWhatsAppReminder,
  } = usePmsWorkspace();

  return (
    <AppShell
      modeLabel={data?.mode || 'local_preview'}
      roleLabel={roleView}
      onRoleToggle={toggleRoleView}
      auth={auth}
    >
      {loading && <div className="rounded-2xl bg-white p-8 text-sm font-medium text-slate-600">Loading FinSync PMS Task Board...</div>}
      {error && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      {data && (
        <TaskBoard
          tasks={data.clientTasks}
          tasksMaster={data.tasksMaster}
          employees={data.employees}
          clients={data.clients}
          logsByTaskId={data.logsByTaskId}
          role={roleView}
          onUpdateProgress={updateProgress}
          onSaveSop={saveSop}
          onReassignTask={reassignTask}
          onUpdateFollowUpDate={updateFollowUpDate}
          onRunRecurringEngine={runRecurringEngine}
          onCreateEngagement={createEngagement}
          onSendWhatsAppReminder={(task, options) => sendWhatsAppReminder(task, options)}
        />
      )}
    </AppShell>
  );
}
