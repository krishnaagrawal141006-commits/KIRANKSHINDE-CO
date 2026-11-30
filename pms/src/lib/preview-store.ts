import fs from 'node:fs';
import path from 'node:path';
import { formatInvoiceNumber, getIndianFyCode, resolveEntityPrefix } from './gst.ts';
import type {
  BillingEntity,
  ClientSummary,
  ClientTaskItem,
  EmployeeProfile,
  InvoiceRecord,
  InvoiceType,
  RecurrenceFrequency,
  RecurrenceTemplateItem,
  SopStep,
  TaskLogEntry,
  TaskMaster,
  TaskStatus,
} from '../types/pms.ts';

const seedPathCandidates = [
  path.join(process.cwd(), 'src', 'data', 'finsync_master_seed.json'),
  path.join(process.cwd(), 'pms', 'src', 'data', 'finsync_master_seed.json'),
];
interface RawSeedTask {
  task_id: number;
  name: string;
  department_id: number;
  department_name: string;
  is_recurring: boolean;
  frequency: RecurrenceFrequency | null;
  hsn_sac: string;
  udin_required: boolean;
  is_active: boolean;
  is_legacy_tax: boolean;
  sop_steps: SopStep[];
}

interface RawSeedEntity {
  id: string;
  name: string;
  gst_enabled: boolean;
  default: boolean;
}

const seedFilePath = seedPathCandidates.find((p) => fs.existsSync(p)) || seedPathCandidates[0];
const seedJson = JSON.parse(fs.readFileSync(seedFilePath, 'utf8')) as {
  task_statuses: string[];
  billing_entities: RawSeedEntity[];
  tasks_master: RawSeedTask[];
};

const PREVIEW_STATE_FILE = path.join(process.cwd(), '.finsync-preview-state.json');

export interface PreviewDatabaseState {
  tasksMaster: TaskMaster[];
  billingEntities: BillingEntity[];
  employees: EmployeeProfile[];
  clients: ClientSummary[];
  recurrenceTemplates: RecurrenceTemplateItem[];
  clientTasks: ClientTaskItem[];
  taskLogs: TaskLogEntry[];
  invoices: InvoiceRecord[];
  sequences: Record<string, number>;
  otpChallenges: Record<
    string,
    { id: string; otpHash: string; targetId: string; targetEmail: string; purpose: string; expiresAt: number; consumedAt: string | null }
  >;
}

function buildInitialPreviewState(): PreviewDatabaseState {
  const tasksMaster: TaskMaster[] = (seedJson.tasks_master || []).map((t) => ({
    id: t.task_id,
    name: t.name,
    department_id: t.department_id,
    department_name: t.department_name,
    is_recurring: Boolean(t.is_recurring),
    frequency: (t.frequency as RecurrenceFrequency | null) || null,
    hsn_sac: t.hsn_sac,
    udin_required: Boolean(t.udin_required),
    is_active: Boolean(t.is_active),
    is_legacy_tax: Boolean(t.is_legacy_tax),
    sop_steps: (t.sop_steps || []) as SopStep[],
  }));

  const billingEntities: BillingEntity[] = (seedJson.billing_entities || []).map((e) => ({
    id: e.id,
    name: e.name,
    prefix: resolveEntityPrefix(e.id),
    gst_enabled: Boolean(e.gst_enabled),
    gstin: e.id === 'kks_gst' ? '27ABCDE1234F1Z5' : null,
    state_code: '27',
    default: Boolean(e.default),
    upi_id: '7506647791@hdfcbank',
  }));

  const employees: EmployeeProfile[] = [
    {
      id: 'emp-kiran-admin',
      name: 'CA Kiran K. Shinde',
      designation: 'Managing Partner',
      work_email: 'info@cakiran.co.in',
      role: 'admin',
      status: 'Active',
      is_active: true,
      phone: '917506647791',
    },
    {
      id: 'emp-suraj-kks',
      name: 'Suraj KKS',
      designation: 'Senior Audit & Tax Executive',
      work_email: 'suraj@cakiran.co.in',
      role: 'employee',
      status: 'Active',
      is_active: true,
      phone: '919820000001',
    },
    {
      id: 'emp-pooja-tax',
      name: 'Pooja Deshmukh',
      designation: 'GST & TDS Specialist',
      work_email: 'pooja@cakiran.co.in',
      role: 'employee',
      status: 'Active',
      is_active: true,
      phone: '919820000002',
    },
    {
      id: 'emp-harshal-article',
      name: 'Harshal Patil',
      designation: 'Article Assistant',
      work_email: 'harshal@cakiran.co.in',
      role: 'employee',
      status: 'Active',
      is_active: true,
      phone: '919820000003',
    },
  ];

  const clients: ClientSummary[] = [
    {
      id: 'client-anand-more',
      name: 'Anand K More & Associates',
      entity: 'Proprietorship',
      pan: 'ABCDE1234F',
      gstin: '27ABCDE1234F1Z5',
      phone: '919811111111',
      email: 'accounts@anandmore.in',
      state_code: '27',
      is_active: true,
    },
    {
      id: 'client-mjy-nexus',
      name: 'MJY Nexus Pvt Ltd',
      entity: 'Private Limited',
      pan: 'AABCM4321K',
      gstin: '27AABCM4321K1Z8',
      phone: '919822222222',
      email: 'finance@mjynexus.com',
      state_code: '27',
      is_active: true,
    },
    {
      id: 'client-krishna-ent',
      name: 'Krishna Enterprises (Inter-State)',
      entity: 'Partnership Firm',
      pan: 'AAFFK8821M',
      gstin: '24AAFFK8821M1Z2',
      phone: '919405765007',
      email: 'krishna@enterprises.in',
      state_code: '24',
      is_active: true,
    },
  ];

  const tGstr1 = tasksMaster.find((t) => t.id === 132)!; // GSTR 1 Monthly Return
  const tGstr3b = tasksMaster.find((t) => t.id === 135)!; // GSTR 3B Monthly Return
  const t26q = tasksMaster.find((t) => t.id === 3)!; // TDS 26Q Quarterly
  const tItr = tasksMaster.find((t) => t.id === 10)!; // ITR Non Audit
  const tAudit = tasksMaster.find((t) => t.id === 6)!; // Statutory Company Audit

  const recurrenceTemplates: RecurrenceTemplateItem[] = [
    {
      id: 'tpl-mjy-gstr1',
      client_id: 'client-mjy-nexus',
      client_name: 'MJY Nexus Pvt Ltd',
      task_master_id: 132,
      task_name: tGstr1.name,
      assignee_id: 'emp-pooja-tax',
      assignee_name: 'Pooja Deshmukh',
      frequency: 'monthly',
      next_run_date: '2026-11-29', // Due now so recurring trigger creates a new task cleanly!
      last_generated_period: 'Oct 2026',
      is_active: true,
    },
    {
      id: 'tpl-anand-26q',
      client_id: 'client-anand-more',
      client_name: 'Anand K More & Associates',
      task_master_id: 3,
      task_name: t26q.name,
      assignee_id: 'emp-suraj-kks',
      assignee_name: 'Suraj KKS',
      frequency: 'quarterly',
      next_run_date: '2027-01-05',
      last_generated_period: 'Q2 FY26-27',
      is_active: true,
    },
  ];

  const clientTasks: ClientTaskItem[] = [
    {
      id: 'ct-101',
      client_id: 'client-anand-more',
      client_name: 'Anand K More & Associates',
      client_phone: '919811111111',
      client_email: 'accounts@anandmore.in',
      client_gstin: '27ABCDE1234F1Z5',
      client_state_code: '27',
      task_master_id: tGstr1.id,
      task_name: tGstr1.name,
      department_id: tGstr1.department_id,
      department_name: tGstr1.department_name,
      hsn_sac: tGstr1.hsn_sac,
      udin_required: tGstr1.udin_required,
      is_recurring: tGstr1.is_recurring,
      frequency: tGstr1.frequency,
      is_legacy_tax: tGstr1.is_legacy_tax,
      sop_steps: tGstr1.sop_steps,
      assignee_id: 'emp-pooja-tax',
      assignee_name: 'Pooja Deshmukh',
      assignee_email: 'pooja@cakiran.co.in',
      status: 'Completed',
      due_date: '2026-11-11',
      period_label: 'Oct 2026',
      billing_status: 'unbilled',
      time_spent_minutes: 45,
      latest_remark: 'GSTR-1 filed on GSTN with EVC; ACK saved to Final Shareable.',
      recurrence_template_id: null,
      completed_at: '2026-11-11T11:30:00Z',
    },
    {
      id: 'ct-102',
      client_id: 'client-anand-more',
      client_name: 'Anand K More & Associates',
      client_phone: '919811111111',
      client_email: 'accounts@anandmore.in',
      client_gstin: '27ABCDE1234F1Z5',
      client_state_code: '27',
      task_master_id: tGstr3b.id,
      task_name: tGstr3b.name,
      department_id: tGstr3b.department_id,
      department_name: tGstr3b.department_name,
      hsn_sac: tGstr3b.hsn_sac,
      udin_required: tGstr3b.udin_required,
      is_recurring: tGstr3b.is_recurring,
      frequency: tGstr3b.frequency,
      is_legacy_tax: tGstr3b.is_legacy_tax,
      sop_steps: tGstr3b.sop_steps,
      assignee_id: 'emp-pooja-tax',
      assignee_name: 'Pooja Deshmukh',
      assignee_email: 'pooja@cakiran.co.in',
      status: 'Completed',
      due_date: '2026-11-20',
      period_label: 'Oct 2026',
      billing_status: 'unbilled',
      time_spent_minutes: 60,
      latest_remark: '2B reconciled with Tally purchase register and 3B offset filed.',
      recurrence_template_id: null,
      completed_at: '2026-11-20T14:20:00Z',
    },
    {
      id: 'ct-103',
      client_id: 'client-mjy-nexus',
      client_name: 'MJY Nexus Pvt Ltd',
      client_phone: '919822222222',
      client_email: 'finance@mjynexus.com',
      client_gstin: '27AABCM4321K1Z8',
      client_state_code: '27',
      task_master_id: tAudit.id,
      task_name: tAudit.name,
      department_id: tAudit.department_id,
      department_name: tAudit.department_name,
      hsn_sac: tAudit.hsn_sac,
      udin_required: tAudit.udin_required,
      is_recurring: tAudit.is_recurring,
      frequency: tAudit.frequency,
      is_legacy_tax: tAudit.is_legacy_tax,
      sop_steps: tAudit.sop_steps,
      assignee_id: 'emp-suraj-kks',
      assignee_name: 'Suraj KKS',
      assignee_email: 'suraj@cakiran.co.in',
      status: 'Pending for Approval',
      due_date: '2026-11-30',
      period_label: 'FY 2025-26',
      billing_status: 'unbilled',
      time_spent_minutes: 90,
      latest_remark: 'Balance sheet schedules finalized; awaiting Partner UDIN sign-off.',
      recurrence_template_id: null,
    },
    {
      id: 'ct-104',
      client_id: 'client-krishna-ent',
      client_name: 'Krishna Enterprises (Inter-State)',
      client_phone: '919405765007',
      client_email: 'krishna@enterprises.in',
      client_gstin: '24AAFFK8821M1Z2',
      client_state_code: '24',
      task_master_id: t26q.id,
      task_name: t26q.name,
      department_id: t26q.department_id,
      department_name: t26q.department_name,
      hsn_sac: t26q.hsn_sac,
      udin_required: t26q.udin_required,
      is_recurring: t26q.is_recurring,
      frequency: t26q.frequency,
      is_legacy_tax: t26q.is_legacy_tax,
      sop_steps: t26q.sop_steps,
      assignee_id: 'emp-harshal-article',
      assignee_name: 'Harshal Patil',
      assignee_email: 'harshal@cakiran.co.in',
      status: 'Pending from Client',
      due_date: '2026-12-03',
      period_label: 'Q3 FY26-27',
      billing_status: 'unbilled',
      time_spent_minutes: 30,
      latest_remark: 'Challan workings shared; awaiting vendor PAN confirmation from client.',
      recurrence_template_id: null,
    },
    {
      id: 'ct-105',
      client_id: 'client-mjy-nexus',
      client_name: 'MJY Nexus Pvt Ltd',
      client_phone: '919822222222',
      client_email: 'finance@mjynexus.com',
      client_gstin: '27AABCM4321K1Z8',
      client_state_code: '27',
      task_master_id: tItr.id,
      task_name: tItr.name,
      department_id: tItr.department_id,
      department_name: tItr.department_name,
      hsn_sac: tItr.hsn_sac,
      udin_required: tItr.udin_required,
      is_recurring: tItr.is_recurring,
      frequency: tItr.frequency,
      is_legacy_tax: tItr.is_legacy_tax,
      sop_steps: tItr.sop_steps,
      assignee_id: 'emp-suraj-kks',
      assignee_name: 'Suraj KKS',
      assignee_email: 'suraj@cakiran.co.in',
      status: 'In Process',
      due_date: '2026-12-05',
      period_label: 'AY 2026-27',
      billing_status: 'unbilled',
      time_spent_minutes: 45,
      latest_remark: '26AS/AIS reconciled with Winman draft computation.',
      recurrence_template_id: 'tpl-anand-26q',
    },
  ];

  const taskLogs: TaskLogEntry[] = [
    {
      id: 'log-1',
      client_task_id: 'ct-103',
      actor_name: 'Suraj KKS',
      status: 'In Process',
      time_spent_minutes: 60,
      remark: 'Completed fixed asset register & depreciation schedule.',
      created_at: '2026-11-27T11:15:00Z',
    },
    {
      id: 'log-2',
      client_task_id: 'ct-103',
      actor_name: 'Suraj KKS',
      status: 'Pending for Approval',
      time_spent_minutes: 30,
      remark: 'Balance sheet schedules finalized; awaiting Partner UDIN sign-off.',
      created_at: '2026-11-28T16:40:00Z',
    },
  ];

  return {
    tasksMaster,
    billingEntities,
    employees,
    clients,
    recurrenceTemplates,
    clientTasks,
    taskLogs,
    invoices: [],
    sequences: {
      'kks_gst:proforma:26-27': 0,
      'kks_gst:final:26-27': 0,
      'shinde_assoc:proforma:26-27': 0,
      'shinde_assoc:final:26-27': 0,
      'kiran_personal:proforma:26-27': 0,
      'kiran_personal:final:26-27': 0,
    },
    otpChallenges: {},
  };
}

export function readPreviewState(): PreviewDatabaseState {
  try {
    if (fs.existsSync(PREVIEW_STATE_FILE)) {
      return JSON.parse(fs.readFileSync(PREVIEW_STATE_FILE, 'utf8')) as PreviewDatabaseState;
    }
  } catch {
    // Fall back to clean seed state if file is unreadable
  }
  const initial = buildInitialPreviewState();
  writePreviewState(initial);
  return initial;
}

export function writePreviewState(state: PreviewDatabaseState): void {
  fs.writeFileSync(PREVIEW_STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
}

export function nextPreviewInvoiceNumber(
  state: PreviewDatabaseState,
  entityId: string,
  invoiceType: InvoiceType
): string {
  const fyCode = getIndianFyCode();
  const key = `${entityId}:${invoiceType}:${fyCode}`;
  const nextSeq = (state.sequences[key] || 0) + 1;
  state.sequences[key] = nextSeq;
  const prefix = resolveEntityPrefix(entityId, state.billingEntities);
  return formatInvoiceNumber(prefix, fyCode, nextSeq, invoiceType);
}

export function formatPeriodLabel(dateStr: string, frequency: RecurrenceFrequency): string {
  const dt = new Date(`${dateStr}T00:00:00Z`);
  const fy = getIndianFyCode(dt);
  const monthIdx = dt.getUTCMonth() + 1;
  if (frequency === 'monthly') {
    const mon = dt.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    return `${mon} ${dt.getUTCFullYear()}`;
  }
  if (frequency === 'quarterly') {
    const q = monthIdx >= 4 && monthIdx <= 6 ? 'Q1' : monthIdx >= 7 && monthIdx <= 9 ? 'Q2' : monthIdx >= 10 ? 'Q3' : 'Q4';
    return `${q} FY${fy}`;
  }
  return `FY ${fy}`;
}

export function computeNextRunDate(dateStr: string, frequency: RecurrenceFrequency): string {
  const dt = new Date(`${dateStr}T00:00:00Z`);
  if (frequency === 'monthly') dt.setUTCMonth(dt.getUTCMonth() + 1);
  else if (frequency === 'quarterly') dt.setUTCMonth(dt.getUTCMonth() + 3);
  else dt.setUTCFullYear(dt.getUTCFullYear() + 1);
  return dt.toISOString().slice(0, 10);
}

export function mapTaskStatusLabel(s: string): TaskStatus {
  return (seedJson.task_statuses.includes(s) ? s : 'On Board') as TaskStatus;
}
