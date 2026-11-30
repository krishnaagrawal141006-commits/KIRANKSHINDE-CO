import crypto from 'node:crypto';
import { computeInvoiceTotals, getIndianFyCode, formatInvoiceNumber, resolveEntityPrefix } from './gst.ts';
import { syncTaskFollowUpToGoogleCalendar } from './gcal.ts';
import {
  generateSixDigitOtp,
  getCommonMailboxEmail,
  hashOtpCode,
  sendCommonMailboxEmail,
  verifyOtpHash,
} from './mailer.ts';
import {
  computeNextRunDate,
  formatPeriodLabel,
  mapTaskStatusLabel,
  nextPreviewInvoiceNumber,
  readPreviewState,
  writePreviewState,
} from './preview-store.ts';
import { getSupabaseServiceClient } from './supabase/admin.ts';
import type {
  BillingEntity,
  ClientSummary,
  ClientTaskItem,
  EmployeeProfile,
  GstMode,
  InvoiceLineItem,
  InvoiceRecord,
  InvoiceType,
  RecurrenceFrequency,
  RecurrenceTemplateItem,
  SopStep,
  TaskLogEntry,
  TaskMaster,
  TaskStatus,
} from '../types/pms.ts';

export interface PmsBootstrapPayload {
  mode: 'supabase_live' | 'local_preview';
  tasksMaster: TaskMaster[];
  billingEntities: BillingEntity[];
  employees: EmployeeProfile[];
  clients: ClientSummary[];
  clientTasks: ClientTaskItem[];
  recurrenceTemplates: RecurrenceTemplateItem[];
  logsByTaskId: Record<string, TaskLogEntry[]>;
  invoices: InvoiceRecord[];
}

export async function getPmsBootstrap(): Promise<PmsBootstrapPayload> {
  const svc = getSupabaseServiceClient();
  if (!svc) {
    const s = readPreviewState();
    const logsByTaskId: Record<string, TaskLogEntry[]> = {};
    for (const log of s.taskLogs) {
      logsByTaskId[log.client_task_id] = logsByTaskId[log.client_task_id] || [];
      logsByTaskId[log.client_task_id].push(log);
    }
    return {
      mode: 'local_preview',
      tasksMaster: s.tasksMaster,
      billingEntities: s.billingEntities,
      employees: s.employees,
      clients: s.clients,
      clientTasks: s.clientTasks,
      recurrenceTemplates: s.recurrenceTemplates,
      logsByTaskId,
      invoices: s.invoices,
    };
  }

  const [tmRes, beRes, empRes, clRes, ctRes, rtRes, logRes, invRes] = await Promise.all([
    svc.from('tasks_master').select('*').order('id', { ascending: true }),
    svc.from('billing_entities').select('*').order('default', { ascending: false }),
    svc.from('employees').select('*').order('name', { ascending: true }),
    svc.from('clients').select('*').order('name', { ascending: true }),
    svc.from('client_tasks').select('*').order('created_at', { ascending: false }),
    svc.from('recurrence_templates').select('*').order('next_run_date', { ascending: true }),
    svc.from('task_logs').select('*').order('created_at', { ascending: false }),
    svc.from('invoices').select('*').order('created_at', { ascending: false }),
  ]);

  if (tmRes.error || ctRes.error || beRes.error) {
    // Migrations haven't been executed on Supabase yet -> fall back cleanly with local seed workspace
    const s = readPreviewState();
    const logsByTaskId: Record<string, TaskLogEntry[]> = {};
    for (const log of s.taskLogs) {
      logsByTaskId[log.client_task_id] = logsByTaskId[log.client_task_id] || [];
      logsByTaskId[log.client_task_id].push(log);
    }
    return {
      mode: 'local_preview',
      tasksMaster: s.tasksMaster,
      billingEntities: s.billingEntities,
      employees: s.employees,
      clients: s.clients,
      clientTasks: s.clientTasks,
      recurrenceTemplates: s.recurrenceTemplates,
      logsByTaskId,
      invoices: s.invoices,
    };
  }

  const tasksMaster = (tmRes.data || []) as TaskMaster[];
  const taskMap = new Map(tasksMaster.map((t) => [t.id, t]));
  const employees = (empRes.data || []).map((e) => ({
    ...e,
    is_active: e.is_active ?? e.status !== 'Exited',
  })) as EmployeeProfile[];
  const empMap = new Map(employees.map((e) => [e.id, e]));
  const clients = (clRes.data || []) as ClientSummary[];
  const clientMap = new Map(clients.map((c) => [c.id, c]));

  const clientTasks: ClientTaskItem[] = (ctRes.data || []).map((row) => {
    const tm = taskMap.get(row.task_master_id);
    const cl = clientMap.get(row.client_id);
    const emp = row.assignee_id ? empMap.get(row.assignee_id) : undefined;
    return {
      id: row.id,
      client_id: row.client_id,
      client_name: cl?.name || row.client_id,
      client_phone: cl?.phone || null,
      client_email: cl?.email || null,
      client_gstin: cl?.gstin || null,
      client_state_code: cl?.state_code || '27',
      task_master_id: row.task_master_id,
      task_name: tm?.name || `Task #${row.task_master_id}`,
      department_id: tm?.department_id || 0,
      department_name: tm?.department_name || 'General',
      hsn_sac: tm?.hsn_sac || '998232',
      udin_required: Boolean(tm?.udin_required),
      is_recurring: Boolean(tm?.is_recurring),
      frequency: tm?.frequency || null,
      is_legacy_tax: Boolean(tm?.is_legacy_tax),
      sop_steps: Array.isArray(tm?.sop_steps) ? tm.sop_steps : [],
      assignee_id: row.assignee_id || null,
      assignee_name: emp?.name || 'Unassigned',
      assignee_email: emp?.work_email || null,
      status: mapTaskStatusLabel(row.status),
      due_date: row.due_date || null,
      period_label: row.period_label || null,
      billing_status: row.billing_status || 'unbilled',
      time_spent_minutes: Number(row.time_spent_minutes || 0),
      latest_remark: row.latest_remark || null,
      recurrence_template_id: row.recurrence_template_id || null,
      udin_number: row.udin_number || null,
      gcal_event_id: row.gcal_event_id || null,
      completed_at: row.completed_at || null,
      updated_at: row.updated_at || null,
    };
  });

  const logsByTaskId: Record<string, TaskLogEntry[]> = {};
  for (const l of (logRes.data || []) as TaskLogEntry[]) {
    logsByTaskId[l.client_task_id] = logsByTaskId[l.client_task_id] || [];
    logsByTaskId[l.client_task_id].push(l);
  }

  const recurrenceTemplates: RecurrenceTemplateItem[] = (rtRes.data || []).map((r) => ({
    id: r.id,
    client_id: r.client_id,
    client_name: clientMap.get(r.client_id)?.name || r.client_id,
    task_master_id: r.task_master_id,
    task_name: taskMap.get(r.task_master_id)?.name || `Task #${r.task_master_id}`,
    assignee_id: r.assignee_id || null,
    assignee_name: r.assignee_id ? empMap.get(r.assignee_id)?.name || 'Unassigned' : 'Unassigned',
    frequency: r.frequency,
    next_run_date: r.next_run_date,
    last_generated_period: r.last_generated_period || null,
    is_active: Boolean(r.is_active),
  }));

  const billingEntities = (beRes.data || []) as BillingEntity[];
  const beMap = new Map(billingEntities.map((b) => [b.id, b]));
  const invoices: InvoiceRecord[] = (invRes.data || []).map((inv) => {
    const be = inv.billing_entity_id ? beMap.get(inv.billing_entity_id) : undefined;
    return {
      ...inv,
      billing_entity_name: be?.name || 'Kiran K. Shinde & Co.',
      billing_entity_prefix: be?.prefix || resolveEntityPrefix(inv.billing_entity_id || 'kks_gst', billingEntities),
      task_ids: Array.isArray(inv.task_ids) ? inv.task_ids : [],
      line_items: Array.isArray(inv.line_items) ? inv.line_items : [],
      total: Number(inv.total || inv.amount || 0),
      subtotal: Number(inv.subtotal || inv.amount || 0),
      cgst: Number(inv.cgst || 0),
      sgst: Number(inv.sgst || 0),
      igst: Number(inv.igst || 0),
    };
  });

  return {
    mode: 'supabase_live',
    tasksMaster,
    billingEntities,
    employees,
    clients,
    clientTasks,
    recurrenceTemplates,
    logsByTaskId,
    invoices,
  };
}

export async function recordTaskProgress(input: {
  clientTaskId: string;
  userId: string | null;
  actorName: string;
  status: TaskStatus;
  timeSpentMinutes: number;
  remark: string;
}) {
  const mins = Number(input.timeSpentMinutes);
  const remark = String(input.remark || '').trim();
  if (!Number.isFinite(mins) || mins <= 0) {
    throw new Error('time_spent_minutes must be greater than 0');
  }
  if (!remark) {
    throw new Error('Mandatory work remark cannot be empty');
  }

  const svc = getSupabaseServiceClient();
  if (!svc) {
    const state = readPreviewState();
    const task = state.clientTasks.find((t) => t.id === input.clientTaskId);
    if (!task) throw new Error('Engagement task not found');
    task.status = input.status;
    task.time_spent_minutes += Math.round(mins);
    task.latest_remark = remark;
    if (input.status === 'Completed' && !task.completed_at) {
      task.completed_at = new Date().toISOString();
    } else if (input.status !== 'Completed') {
      task.completed_at = null;
    }
    const entry: TaskLogEntry = {
      id: `log-${crypto.randomUUID()}`,
      client_task_id: task.id,
      user_id: input.userId,
      actor_name: input.actorName,
      status: input.status,
      time_spent_minutes: Math.round(mins),
      remark,
      created_at: new Date().toISOString(),
    };
    state.taskLogs.unshift(entry);
    writePreviewState(state);
    return { task, log: entry };
  }

  const { data, error } = await svc.rpc('log_client_task_progress', {
    p_client_task_id: input.clientTaskId,
    p_user_id: input.userId,
    p_status: input.status,
    p_time_spent_minutes: Math.round(mins),
    p_remark: remark,
  });
  if (error) throw new Error(error.message);
  return { task: data };
}

export async function persistReassignment(clientTaskId: string, newAssigneeId: string | null) {
  const svc = getSupabaseServiceClient();
  if (!svc) {
    const state = readPreviewState();
    const task = state.clientTasks.find((t) => t.id === clientTaskId);
    if (!task) throw new Error('Task not found');
    const emp = state.employees.find((e) => e.id === newAssigneeId);
    task.assignee_id = newAssigneeId || null;
    task.assignee_name = emp?.name || 'Unassigned';
    task.assignee_email = emp?.work_email || null;
    if (task.recurrence_template_id) {
      const tpl = state.recurrenceTemplates.find((r) => r.id === task.recurrence_template_id);
      if (tpl) {
        tpl.assignee_id = newAssigneeId || null;
        tpl.assignee_name = emp?.name || 'Unassigned';
      }
    }
    writePreviewState(state);
    return task;
  }

  const { data, error } = await svc.rpc('reassign_client_task', {
    p_client_task_id: clientTaskId,
    p_new_assignee_id: newAssigneeId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function disableEmployeeAndTransfer(input: {
  exitedEmployeeId: string;
  replacementEmployeeId: string;
  exitDate: string;
}) {
  if (input.exitedEmployeeId === input.replacementEmployeeId) {
    throw new Error('Replacement employee must be different from exited employee');
  }
  const svc = getSupabaseServiceClient();
  if (!svc) {
    const state = readPreviewState();
    const exited = state.employees.find((e) => e.id === input.exitedEmployeeId);
    const replacement = state.employees.find((e) => e.id === input.replacementEmployeeId);
    if (!exited || !replacement) throw new Error('Employee record not found');

    exited.is_active = false;
    exited.status = 'Exited';
    exited.exit_date = input.exitDate;

    let activeTasksTransferred = 0;
    for (const t of state.clientTasks) {
      if (t.assignee_id === exited.id && t.status !== 'Completed') {
        t.assignee_id = replacement.id;
        t.assignee_name = replacement.name;
        t.assignee_email = replacement.work_email || null;
        activeTasksTransferred += 1;
      }
    }
    let recurrenceTemplatesTransferred = 0;
    for (const r of state.recurrenceTemplates) {
      if (r.assignee_id === exited.id && r.is_active) {
        r.assignee_id = replacement.id;
        r.assignee_name = replacement.name;
        recurrenceTemplatesTransferred += 1;
      }
    }
    writePreviewState(state);
    return {
      exitedEmployeeId: exited.id,
      replacementEmployeeId: replacement.id,
      activeTasksTransferred,
      recurrenceTemplatesTransferred,
    };
  }

  const { data, error } = await svc.rpc('disable_employee_and_reassign', {
    p_exited_employee_id: input.exitedEmployeeId,
    p_replacement_employee_id: input.replacementEmployeeId,
    p_exit_date: input.exitDate,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateMasterSopSteps(taskMasterId: number, sopSteps: SopStep[]) {
  const normalized = sopSteps.map((s, idx) => ({ order: idx + 1, step: String(s.step || '').trim() })).filter((s) => s.step);
  const svc = getSupabaseServiceClient();
  if (!svc) {
    const state = readPreviewState();
    const tm = state.tasksMaster.find((x) => x.id === taskMasterId);
    if (!tm) throw new Error('Service master item not found');
    tm.sop_steps = normalized;
    for (const ct of state.clientTasks) {
      if (ct.task_master_id === taskMasterId) ct.sop_steps = normalized;
    }
    writePreviewState(state);
    return tm;
  }

  const { data, error } = await svc
    .from('tasks_master')
    .update({ sop_steps: normalized })
    .eq('id', taskMasterId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateTaskFollowUpAndCalendar(clientTaskId: string, dueDateIso: string) {
  const svc = getSupabaseServiceClient();
  if (!svc) {
    const state = readPreviewState();
    const task = state.clientTasks.find((t) => t.id === clientTaskId);
    if (!task) throw new Error('Task not found');
    const syncRes = await syncTaskFollowUpToGoogleCalendar({
      taskId: task.id,
      title: task.task_name,
      clientName: task.client_name,
      dueDateIso,
      remark: task.latest_remark || undefined,
      existingEventId: task.gcal_event_id,
    });
    task.due_date = dueDateIso;
    task.gcal_event_id = syncRes.eventId;
    writePreviewState(state);
    return syncRes;
  }

  const { data: row, error } = await svc
    .from('client_tasks')
    .select('id, client_id, task_master_id, latest_remark, gcal_event_id')
    .eq('id', clientTaskId)
    .single();
  if (error || !row) throw new Error('Task not found');

  const [{ data: cl }, { data: tm }] = await Promise.all([
    svc.from('clients').select('name').eq('id', row.client_id).maybeSingle(),
    svc.from('tasks_master').select('name').eq('id', row.task_master_id).maybeSingle(),
  ]);

  const syncRes = await syncTaskFollowUpToGoogleCalendar({
    taskId: row.id,
    title: tm?.name || `Task #${row.task_master_id}`,
    clientName: cl?.name || row.client_id,
    dueDateIso,
    remark: row.latest_remark || undefined,
    existingEventId: row.gcal_event_id,
  });

  await svc
    .from('client_tasks')
    .update({ due_date: dueDateIso, gcal_event_id: syncRes.eventId })
    .eq('id', clientTaskId);

  return syncRes;
}

export async function runZeroApprovalRecurringEngine(asOfIso?: string) {
  const asOf = asOfIso || new Date().toISOString().slice(0, 10);
  const svc = getSupabaseServiceClient();
  if (!svc) {
    const state = readPreviewState();
    const createdIds: string[] = [];

    for (const tpl of state.recurrenceTemplates) {
      if (!tpl.is_active || tpl.next_run_date > asOf) continue;
      const tm = state.tasksMaster.find((t) => t.id === tpl.task_master_id);
      const cl = state.clients.find((c) => c.id === tpl.client_id);
      if (!tm || !tm.is_active || !cl || cl.is_active === false) continue;

      const period = formatPeriodLabel(tpl.next_run_date, tpl.frequency);
      const duplicate = state.clientTasks.some(
        (ct) => ct.recurrence_template_id === tpl.id && ct.period_label === period
      );
      if (!duplicate) {
        const emp = state.employees.find((e) => e.id === tpl.assignee_id);
        const newId = `ct-${crypto.randomUUID().slice(0, 8)}`;
        state.clientTasks.unshift({
          id: newId,
          client_id: cl.id,
          client_name: cl.name,
          client_phone: cl.phone || null,
          client_email: cl.email || null,
          client_gstin: cl.gstin || null,
          client_state_code: cl.state_code || '27',
          task_master_id: tm.id,
          task_name: tm.name,
          department_id: tm.department_id,
          department_name: tm.department_name,
          hsn_sac: tm.hsn_sac,
          udin_required: tm.udin_required,
          is_recurring: tm.is_recurring,
          frequency: tm.frequency,
          is_legacy_tax: tm.is_legacy_tax,
          sop_steps: tm.sop_steps,
          assignee_id: tpl.assignee_id,
          assignee_name: emp?.name || 'Unassigned',
          assignee_email: emp?.work_email || null,
          status: 'On Board',
          due_date: tpl.next_run_date,
          period_label: period,
          billing_status: 'unbilled',
          time_spent_minutes: 0,
          latest_remark: `Auto-activated recurring cycle (${period})`,
          recurrence_template_id: tpl.id,
        });
        createdIds.push(newId);
      }

      tpl.last_generated_period = period;
      tpl.next_run_date = computeNextRunDate(tpl.next_run_date, tpl.frequency);
    }

    writePreviewState(state);
    return { asOf, createdCount: createdIds.length, createdIds };
  }

  const { data, error } = await svc.rpc('generate_due_recurring_tasks', { p_as_of: asOf });
  if (error) throw new Error(error.message);
  return data as { asOf: string; createdCount: number; createdIds: string[] };
}

export async function createEngagementOrTemplate(input: {
  clientId: string;
  taskMasterId: number;
  assigneeId: string | null;
  dueDate: string;
  makeRecurring: boolean;
  frequency?: RecurrenceFrequency;
}) {
  const svc = getSupabaseServiceClient();
  if (!svc) {
    const state = readPreviewState();
    const tm = state.tasksMaster.find((x) => x.id === input.taskMasterId);
    const cl = state.clients.find((x) => x.id === input.clientId);
    const emp = state.employees.find((x) => x.id === input.assigneeId);
    if (!tm || !cl) throw new Error('Invalid client or service master');

    let templateId: string | null = null;
    if (input.makeRecurring && (input.frequency || tm.frequency)) {
      const freq = input.frequency || tm.frequency!;
      templateId = `tpl-${crypto.randomUUID().slice(0, 8)}`;
      state.recurrenceTemplates.push({
        id: templateId,
        client_id: cl.id,
        client_name: cl.name,
        task_master_id: tm.id,
        task_name: tm.name,
        assignee_id: input.assigneeId || null,
        assignee_name: emp?.name || 'Unassigned',
        frequency: freq,
        next_run_date: computeNextRunDate(input.dueDate, freq),
        last_generated_period: formatPeriodLabel(input.dueDate, freq),
        is_active: true,
      });
    }

    const period = tm.frequency ? formatPeriodLabel(input.dueDate, tm.frequency) : null;
    const item: ClientTaskItem = {
      id: `ct-${crypto.randomUUID().slice(0, 8)}`,
      client_id: cl.id,
      client_name: cl.name,
      client_phone: cl.phone || null,
      client_email: cl.email || null,
      client_gstin: cl.gstin || null,
      client_state_code: cl.state_code || '27',
      task_master_id: tm.id,
      task_name: tm.name,
      department_id: tm.department_id,
      department_name: tm.department_name,
      hsn_sac: tm.hsn_sac,
      udin_required: tm.udin_required,
      is_recurring: tm.is_recurring,
      frequency: tm.frequency,
      is_legacy_tax: tm.is_legacy_tax,
      sop_steps: tm.sop_steps,
      assignee_id: input.assigneeId || null,
      assignee_name: emp?.name || 'Unassigned',
      assignee_email: emp?.work_email || null,
      status: 'On Board',
      due_date: input.dueDate,
      period_label: period,
      billing_status: 'unbilled',
      time_spent_minutes: 0,
      latest_remark: 'Engagement created on board.',
      recurrence_template_id: templateId,
    };
    state.clientTasks.unshift(item);
    writePreviewState(state);
    return item;
  }

  let templateId: string | null = null;
  if (input.makeRecurring && input.frequency) {
    const { data: tpl, error: tplErr } = await svc
      .from('recurrence_templates')
      .upsert(
        {
          client_id: input.clientId,
          task_master_id: input.taskMasterId,
          assignee_id: input.assigneeId || null,
          frequency: input.frequency,
          next_run_date: computeNextRunDate(input.dueDate, input.frequency),
          is_active: true,
        },
        { onConflict: 'client_id,task_master_id,frequency' }
      )
      .select()
      .single();
    if (tplErr) throw new Error(tplErr.message);
    templateId = tpl.id;
  }

  const { data: task, error } = await svc
    .from('client_tasks')
    .insert({
      client_id: input.clientId,
      task_master_id: input.taskMasterId,
      assignee_id: input.assigneeId || null,
      status: 'On Board',
      due_date: input.dueDate,
      billing_status: 'unbilled',
      recurrence_template_id: templateId,
      latest_remark: 'Engagement created on board.',
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return task;
}

export async function createOrConvertInvoice(input: {
  invoiceType: InvoiceType;
  billingEntityId: string;
  clientId: string;
  lineItems: InvoiceLineItem[];
  gstMode: GstMode;
  dueDate?: string;
  convertFromProformaId?: string;
  pushToTally?: boolean;
}) {
  const svc = getSupabaseServiceClient();
  if (!svc) {
    const state = readPreviewState();
    const entity = state.billingEntities.find((e) => e.id === input.billingEntityId);
    const client = state.clients.find((c) => c.id === input.clientId);
    if (!entity || !client) throw new Error('Billing entity or client not found');

    const totals = computeInvoiceTotals(input.lineItems, entity, input.gstMode);
    const invNum = nextPreviewInvoiceNumber(state, entity.id, input.invoiceType);
    const taskIds = input.lineItems.map((i) => i.client_task_id).filter(Boolean);
    const serviceSummary = input.lineItems.map((i) => `${i.description} (SAC ${i.hsn_sac})`).join('; ');

    const record: InvoiceRecord = {
      id: invNum,
      invoice_number: invNum,
      invoice_type: input.invoiceType,
      billing_entity_id: entity.id,
      billing_entity_name: entity.name,
      billing_entity_prefix: entity.prefix,
      client_id: client.id,
      client_name: client.name,
      service: serviceSummary,
      task_ids: taskIds,
      line_items: input.lineItems,
      gst_mode: totals.gstMode,
      subtotal: totals.subtotal,
      cgst: totals.cgst,
      sgst: totals.sgst,
      igst: totals.igst,
      total: totals.total,
      amount: totals.total,
      status: input.invoiceType === 'proforma' ? 'Proforma' : 'Pending',
      settlement_status: 'unpaid',
      settled_at: null,
      payment_mode: null,
      payment_reference: null,
      otp_verified: false,
      parent_proforma_id: input.convertFromProformaId || null,
      due_date: input.dueDate || new Date().toISOString().slice(0, 10),
      created_at: new Date().toISOString(),
    };

    state.invoices.unshift(record);

    const nextBillingStatus = input.invoiceType === 'final' ? 'billed' : 'proforma';
    for (const ct of state.clientTasks) {
      if (taskIds.includes(ct.id)) {
        ct.billing_status = nextBillingStatus;
      }
    }

    if (input.convertFromProformaId) {
      const oldProforma = state.invoices.find((i) => i.id === input.convertFromProformaId);
      if (oldProforma) oldProforma.status = 'Converted to Final';
    }

    writePreviewState(state);
    return record;
  }

  const [{ data: entity }, { data: client }] = await Promise.all([
    svc.from('billing_entities').select('*').eq('id', input.billingEntityId).single(),
    svc.from('clients').select('*').eq('id', input.clientId).single(),
  ]);
  if (!entity || !client) throw new Error('Billing entity or client not found');

  const totals = computeInvoiceTotals(input.lineItems, entity as BillingEntity, input.gstMode);
  const fyCode = getIndianFyCode();
  const { data: seqNumber, error: seqErr } = await svc.rpc('next_invoice_number', {
    p_billing_entity_id: entity.id,
    p_invoice_type: input.invoiceType,
    p_fy_code: fyCode,
  });
  if (seqErr) {
    throw new Error(seqErr.message);
  }
  const invoiceNumber =
    typeof seqNumber === 'string' && seqNumber
      ? seqNumber
      : formatInvoiceNumber(entity.prefix, fyCode, 1, input.invoiceType);

  const taskIds = input.lineItems.map((i) => i.client_task_id).filter(Boolean);
  const serviceSummary = input.lineItems.map((i) => `${i.description} (SAC ${i.hsn_sac})`).join('; ');

  const { data: inserted, error: insErr } = await svc
    .from('invoices')
    .insert({
      id: invoiceNumber,
      invoice_number: invoiceNumber,
      invoice_type: input.invoiceType,
      billing_entity_id: entity.id,
      client_id: client.id,
      client_name: client.name,
      service: serviceSummary,
      amount: totals.total,
      status: input.invoiceType === 'proforma' ? 'Proforma' : 'Pending',
      due_date: input.dueDate || new Date().toISOString().slice(0, 10),
      task_ids: taskIds,
      line_items: input.lineItems,
      gst_mode: totals.gstMode,
      subtotal: totals.subtotal,
      cgst: totals.cgst,
      sgst: totals.sgst,
      igst: totals.igst,
      total: totals.total,
      settlement_status: 'unpaid',
      parent_proforma_id: input.convertFromProformaId || null,
    })
    .select()
    .single();
  if (insErr) throw new Error(insErr.message);

  if (taskIds.length > 0) {
    await svc
      .from('client_tasks')
      .update({ billing_status: input.invoiceType === 'final' ? 'billed' : 'proforma' })
      .in('id', taskIds);
  }

  if (input.convertFromProformaId) {
    await svc.from('invoices').update({ status: 'Converted to Final' }).eq('id', input.convertFromProformaId);
  }

  if (input.invoiceType === 'final' && input.pushToTally) {
    await svc.from('tally_sync_queue').insert({
      source_type: 'invoice',
      source_id: invoiceNumber,
      client_name: client.name,
      voucher_type: 'Sales',
      amount: totals.total,
      narration: `${entity.name}: ${serviceSummary}`,
      party_ledger: client.name,
    });
  }

  return inserted;
}

export async function requestSettlementOtp(input: {
  invoiceId: string;
  action: 'mark_settled' | 'unmark' | 'edit_payment';
  userId: string | null;
}) {
  const otp = generateSixDigitOtp();
  const otpHash = hashOtpCode(otp);
  const mailbox = getCommonMailboxEmail();
  const expiresAtIso = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  const mailRes = await sendCommonMailboxEmail({
    to: mailbox,
    subject: `[FinSync OS OTP] Settlement Verification for Invoice ${input.invoiceId}`,
    text: `Your 6-digit verification OTP to confirm '${input.action}' for invoice ${input.invoiceId} is: ${otp}. Valid for 10 minutes.`,
    html: `<div style="font-family:sans-serif;padding:16px"><h3>FinSync OS Settlement Verification</h3><p>Invoice: <strong>${input.invoiceId}</strong></p><p>Action: <strong>${input.action}</strong></p><p style="font-size:24px;letter-spacing:4px;font-weight:bold;color:#1d4ed8">${otp}</p><p>Valid for 10 minutes. Routed via common info@ mailbox.</p></div>`,
  });

  const svc = getSupabaseServiceClient();
  if (!svc) {
    const state = readPreviewState();
    const challengeId = `otp-${crypto.randomUUID()}`;
    state.otpChallenges[challengeId] = {
      id: challengeId,
      otpHash,
      targetId: input.invoiceId,
      targetEmail: mailbox,
      purpose: input.action,
      expiresAt: Date.now() + 10 * 60 * 1000,
      consumedAt: null,
    };
    writePreviewState(state);
    return {
      challengeId,
      targetEmail: mailbox,
      deliveryMode: mailRes.deliveryMode,
      devPreviewOtp: process.env.NODE_ENV !== 'production' ? otp : undefined,
    };
  }

  const { data, error } = await svc
    .from('otp_verifications')
    .insert({
      purpose: input.action,
      target_id: input.invoiceId,
      target_email: mailbox,
      otp_hash: otpHash,
      expires_at: expiresAtIso,
      created_by: input.userId,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);

  return {
    challengeId: data.id,
    targetEmail: mailbox,
    deliveryMode: mailRes.deliveryMode,
    devPreviewOtp: process.env.NODE_ENV !== 'production' && !mailRes.sent ? otp : undefined,
  };
}

export async function confirmSettlementWithOtp(input: {
  challengeId: string;
  otpCode: string;
  invoiceId: string;
  action: 'mark_settled' | 'unmark' | 'edit_payment';
  paymentMode?: string;
  paymentReference?: string;
}) {
  const svc = getSupabaseServiceClient();
  if (!svc) {
    const state = readPreviewState();
    const ch = state.otpChallenges[input.challengeId];
    if (!ch || ch.targetId !== input.invoiceId || ch.purpose !== input.action) {
      throw new Error('Invalid or mismatched OTP challenge');
    }
    if (ch.consumedAt || Date.now() > ch.expiresAt) {
      throw new Error('OTP challenge has expired or was already used');
    }
    if (!verifyOtpHash(input.otpCode, ch.otpHash)) {
      throw new Error('Invalid 6-digit OTP');
    }
    const inv = state.invoices.find((i) => i.id === input.invoiceId);
    if (!inv) throw new Error('Invoice not found');

    ch.consumedAt = new Date().toISOString();
    if (input.action === 'unmark') {
      inv.settlement_status = 'unpaid';
      inv.status = inv.invoice_type === 'proforma' ? 'Proforma' : 'Pending';
      inv.settled_at = null;
      inv.otp_verified = true;
    } else {
      inv.settlement_status = 'settled';
      inv.status = 'Paid';
      inv.settled_at = new Date().toISOString();
      inv.payment_mode = input.paymentMode || inv.payment_mode || 'UPI / NEFT';
      inv.payment_reference = input.paymentReference || inv.payment_reference || '';
      inv.otp_verified = true;
    }
    writePreviewState(state);
    return inv;
  }

  const { data: ch, error: chErr } = await svc
    .from('otp_verifications')
    .select('*')
    .eq('id', input.challengeId)
    .single();
  if (chErr || !ch || ch.target_id !== input.invoiceId || ch.purpose !== input.action) {
    throw new Error('Invalid OTP challenge');
  }
  if (ch.consumed_at || new Date(ch.expires_at).getTime() < Date.now()) {
    throw new Error('OTP expired or already used');
  }
  if (!verifyOtpHash(input.otpCode, ch.otp_hash)) {
    throw new Error('Incorrect 6-digit Email OTP');
  }

  await svc.from('otp_verifications').update({ consumed_at: new Date().toISOString() }).eq('id', ch.id);

  const patch =
    input.action === 'unmark'
      ? {
          settlement_status: 'unpaid',
          status: 'Pending',
          settled_at: null,
          otp_verified: true,
        }
      : {
          settlement_status: 'settled',
          status: 'Paid',
          settled_at: new Date().toISOString(),
          payment_mode: input.paymentMode || 'UPI / NEFT',
          payment_reference: input.paymentReference || '',
          otp_verified: true,
        };

  const { data: inv, error: invErr } = await svc
    .from('invoices')
    .update(patch)
    .eq('id', input.invoiceId)
    .select()
    .single();
  if (invErr) throw new Error(invErr.message);
  return inv;
}
