'use client';

import { useCallback, useEffect, useState } from 'react';
import type { PmsBootstrapPayload } from '@/lib/pms-repository';
import type {
  ClientTaskItem,
  GstMode,
  InvoiceLineItem,
  InvoiceType,
  RecurrenceFrequency,
  SopStep,
  TaskStatus,
} from '@/types/pms';

async function postJson<T>(url: string, body: unknown, method: 'POST' | 'PATCH' = 'POST'): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function usePmsWorkspace() {
  const [data, setData] = useState<PmsBootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleView, setRoleView] = useState<'admin' | 'employee'>('admin');

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/pms/bootstrap', { cache: 'no-store' });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Failed to load PMS workspace');
      setData(payload);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    data,
    loading,
    error,
    roleView,
    toggleRoleView: () => setRoleView((prev) => (prev === 'admin' ? 'employee' : 'admin')),
    refresh,
    async updateProgress(payload: {
      clientTaskId: string;
      status: TaskStatus;
      timeSpentMinutes: number;
      remark: string;
    }) {
      await postJson('/api/tasks/update-progress', payload);
      await refresh();
    },
    async saveSop(taskMasterId: number, sopSteps: SopStep[]) {
      await postJson('/api/tasks/sop', { taskMasterId, sopSteps }, 'PATCH');
      await refresh();
    },
    async reassignTask(clientTaskId: string, newAssigneeId: string) {
      await postJson('/api/tasks/reassign', { clientTaskId, newAssigneeId: newAssigneeId || null });
      await refresh();
    },
    async updateFollowUpDate(clientTaskId: string, dueDate: string) {
      const res = await postJson<{ deepLinkUrl?: string; mode?: string; icsContent?: string }>(
        '/api/tasks/followup',
        { clientTaskId, dueDate }
      );
      await refresh();
      return res;
    },
    async runRecurringEngine() {
      const res = await postJson<{ createdCount: number }>('/api/cron/recurring', {});
      await refresh();
      return res;
    },
    async createEngagement(payload: {
      clientId: string;
      taskMasterId: number;
      assigneeId: string;
      dueDate: string;
      makeRecurring: boolean;
      frequency?: RecurrenceFrequency;
    }) {
      await postJson('/api/tasks/create', payload);
      await refresh();
    },
    async disableEmployee(payload: {
      exitedEmployeeId: string;
      replacementEmployeeId: string;
      exitDate: string;
    }) {
      await postJson('/api/employees/disable', payload);
      await refresh();
    },
    async createInvoice(payload: {
      invoiceType: InvoiceType;
      billingEntityId: string;
      clientId: string;
      lineItems: InvoiceLineItem[];
      gstMode: GstMode;
      convertFromProformaId?: string;
      pushToTally?: boolean;
    }) {
      await postJson('/api/billing/invoices', payload);
      await refresh();
    },
    async requestSettlementOtp(invoiceId: string, action: 'mark_settled' | 'unmark' | 'edit_payment') {
      return postJson<{
        challengeId: string;
        targetEmail: string;
        deliveryMode: string;
        devPreviewOtp?: string;
      }>('/api/billing/otp', { phase: 'request', invoiceId, action });
    },
    async confirmSettlementOtp(payload: {
      challengeId: string;
      otpCode: string;
      invoiceId: string;
      action: 'mark_settled' | 'unmark' | 'edit_payment';
      paymentMode?: string;
      paymentReference?: string;
    }) {
      await postJson('/api/billing/otp', { phase: 'verify', ...payload });
      await refresh();
    },
    async sendWhatsAppReminder(
      taskOrInput:
        | ClientTaskItem
        | {
            clientName: string;
            phone?: string | null;
            taskName: string;
            departmentName?: string | null;
            taskMasterId?: number | null;
            dueDate?: string | null;
            periodLabel?: string | null;
          },
      options?: {
        sheetId?: string;
        clientType?: 'regular' | 'new';
        customItems?: string[];
        message?: string;
      }
    ) {
      const isTask = 'task_name' in taskOrInput;
      return postJson<{
        queuedToHost: boolean;
        phone: string;
        message: string;
        uploadUrl: string;
        matchedOdsSheet?: { id: string; sheetName: string; title: string };
        documentsChecklist?: string[];
        hostNote?: string;
      }>('/api/reminders/whatsapp', {
        phone: isTask ? taskOrInput.client_phone : taskOrInput.phone,
        clientName: isTask ? taskOrInput.client_name : taskOrInput.clientName,
        taskName: isTask ? taskOrInput.task_name : taskOrInput.taskName,
        departmentName: isTask ? taskOrInput.department_name : taskOrInput.departmentName,
        taskMasterId: isTask ? taskOrInput.task_master_id : taskOrInput.taskMasterId,
        dueDate: isTask ? taskOrInput.due_date : taskOrInput.dueDate,
        periodLabel: isTask ? taskOrInput.period_label : taskOrInput.periodLabel,
        sheetId: options?.sheetId,
        clientType: options?.clientType,
        customItems: options?.customItems,
        message: options?.message,
      });
    },
    async saveToLocalVault(payload: {
      clientName: string;
      category: string;
      visibility: 'working' | 'final';
      fileName: string;
      textContent?: string;
      dataBase64?: string;
    }) {
      return postJson<{ ok: boolean; mode: string; savedPath?: string; fy?: string }>(
        '/api/vault/download-hook',
        payload
      );
    },
  };
}
