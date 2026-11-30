'use client';

import { useCallback, useEffect, useState } from 'react';
import type { PmsBootstrapPayload } from '@/lib/pms-repository';
import { createPmsBrowserClient } from '@/lib/supabase/client';
import type {
  ClientTaskItem,
  GstMode,
  InvoiceLineItem,
  InvoiceType,
  RecurrenceFrequency,
  SopStep,
  TaskStatus,
} from '@/types/pms';

export interface PmsAuthContextState {
  requiresLogin: boolean;
  email: string | null;
  isAdmin: boolean;
  signingIn: boolean;
  signInError: string | null;
  signIn: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
}

async function getAuthHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...(extra || {}) };
  try {
    const sb = createPmsBrowserClient();
    const { data } = await sb.auth.getSession();
    if (data.session?.access_token) {
      headers.Authorization = `Bearer ${data.session.access_token}`;
    }
  } catch {
    // Allow unauthenticated fallback when server runs in local preview mode
  }
  return headers;
}

async function postJson<T>(url: string, body: unknown, method: 'POST' | 'PATCH' = 'POST'): Promise<T> {
  const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
  const res = await fetch(url, {
    method,
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function usePmsWorkspace() {
  const [data, setData] = useState<(PmsBootstrapPayload & { actor?: { email?: string; isAdmin?: boolean } }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleView, setRoleView] = useState<'admin' | 'employee'>('admin');
  const [requiresLogin, setRequiresLogin] = useState(false);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [actorIsAdmin, setActorIsAdmin] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/pms/bootstrap', { cache: 'no-store', headers });
      const payload = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setData(null);
        setRequiresLogin(true);
        setError(null);
        return;
      }
      if (!res.ok) throw new Error(payload.error || 'Failed to load PMS workspace');
      setData(payload);
      setRequiresLogin(false);
      const isAdminActor = payload.actor?.isAdmin !== false;
      setActorIsAdmin(isAdminActor);
      setAuthEmail(payload.actor?.email || null);
      if (!isAdminActor) {
        setRoleView('employee');
      }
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

  const signIn = useCallback(
    async (email: string, password: string) => {
      setSigningIn(true);
      setSignInError(null);
      try {
        const sb = createPmsBrowserClient();
        const { error: authErr } = await sb.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authErr) {
          setSignInError(authErr.message);
          return false;
        }
        setLoading(true);
        await refresh();
        return true;
      } catch (err) {
        setSignInError(err instanceof Error ? err.message : 'Sign-in failed');
        return false;
      } finally {
        setSigningIn(false);
      }
    },
    [refresh]
  );

  const signOut = useCallback(async () => {
    try {
      await createPmsBrowserClient().auth.signOut();
    } catch {
      // Ignore client signout error
    }
    setData(null);
    setAuthEmail(null);
    setLoading(true);
    await refresh();
  }, [refresh]);

  return {
    data,
    loading,
    error,
    roleView,
    auth: {
      requiresLogin,
      email: authEmail,
      isAdmin: actorIsAdmin,
      signingIn,
      signInError,
      signIn,
      signOut,
    } satisfies PmsAuthContextState,
    toggleRoleView: () => {
      if (!actorIsAdmin) return;
      setRoleView((prev) => (prev === 'admin' ? 'employee' : 'admin'));
    },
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
