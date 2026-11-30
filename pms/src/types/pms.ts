export const TASK_STATUSES = [
  'On Board',
  'Pending',
  'In Process',
  'Pending with Employee',
  'Rechecking',
  'Pending from Client',
  'Pending from Department',
  'Pending for Approval',
  'Completed',
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TIME_PRESETS_MINUTES = [15, 30, 45, 60] as const;

export type RecurrenceFrequency = 'monthly' | 'quarterly' | 'yearly';
export type BillingStatus = 'unbilled' | 'proforma' | 'billed' | 'na';
export type InvoiceType = 'proforma' | 'final';
export type GstMode = 'none' | 'cgst_sgst' | 'igst';
export type SettlementStatus = 'unpaid' | 'settled';

export interface SopStep {
  order: number;
  step: string;
}

export interface TaskMaster {
  id: number;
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

export interface EmployeeProfile {
  id: string;
  auth_user_id?: string | null;
  name: string;
  designation?: string | null;
  work_email?: string | null;
  role: string;
  status: string;
  is_active: boolean;
  exit_date?: string | null;
  phone?: string | null;
}

export interface ClientSummary {
  id: string;
  name: string;
  entity?: string | null;
  pan?: string | null;
  gstin?: string | null;
  phone?: string | null;
  email?: string | null;
  state_code?: string | null;
  is_active?: boolean;
}

export interface TaskLogEntry {
  id: string;
  client_task_id: string;
  user_id?: string | null;
  actor_name?: string;
  status: TaskStatus;
  time_spent_minutes: number;
  remark: string;
  created_at: string;
}

export interface ClientTaskItem {
  id: string;
  client_id: string;
  client_name: string;
  client_phone?: string | null;
  client_email?: string | null;
  client_gstin?: string | null;
  client_state_code?: string | null;
  task_master_id: number;
  task_name: string;
  department_id: number;
  department_name: string;
  hsn_sac: string;
  udin_required: boolean;
  is_recurring: boolean;
  frequency: RecurrenceFrequency | null;
  is_legacy_tax: boolean;
  sop_steps: SopStep[];
  assignee_id: string | null;
  assignee_name: string;
  assignee_email?: string | null;
  status: TaskStatus;
  due_date: string | null;
  period_label: string | null;
  billing_status: BillingStatus;
  time_spent_minutes: number;
  latest_remark: string | null;
  recurrence_template_id: string | null;
  udin_number?: string | null;
  gcal_event_id?: string | null;
  completed_at?: string | null;
  updated_at?: string | null;
  logs?: TaskLogEntry[];
}

export interface RecurrenceTemplateItem {
  id: string;
  client_id: string;
  client_name?: string;
  task_master_id: number;
  task_name?: string;
  assignee_id: string | null;
  assignee_name?: string;
  frequency: RecurrenceFrequency;
  next_run_date: string;
  last_generated_period?: string | null;
  is_active: boolean;
}

export interface BillingEntity {
  id: 'kks_gst' | 'shinde_assoc' | 'kiran_personal' | string;
  name: string;
  prefix: 'KKS' | 'SA' | 'KS' | string;
  gst_enabled: boolean;
  gstin?: string | null;
  state_code?: string;
  default: boolean;
  upi_id?: string | null;
}

export interface InvoiceLineItem {
  client_task_id: string;
  task_master_id: number;
  description: string;
  hsn_sac: string;
  amount: number;
}

export interface InvoiceRecord {
  id: string;
  invoice_number: string | null;
  invoice_type: InvoiceType;
  billing_entity_id: string | null;
  billing_entity_name?: string;
  billing_entity_prefix?: string;
  client_id: string | null;
  client_name: string;
  service: string;
  task_ids: string[];
  line_items: InvoiceLineItem[];
  gst_mode: GstMode;
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  amount: number;
  status: string;
  settlement_status: SettlementStatus;
  settled_at: string | null;
  payment_mode: string | null;
  payment_reference: string | null;
  otp_verified: boolean;
  parent_proforma_id?: string | null;
  due_date: string | null;
  created_at: string;
}

export const BILLING_ENTITY_DEFAULTS: Record<string, { prefix: string; gstRate: number }> = {
  kks_gst: { prefix: 'KKS', gstRate: 0.18 },
  shinde_assoc: { prefix: 'SA', gstRate: 0 },
  kiran_personal: { prefix: 'KS', gstRate: 0 },
};

export const STATUS_COLORS: Record<TaskStatus, string> = {
  'On Board': 'bg-slate-100 text-slate-800 border-slate-300',
  Pending: 'bg-amber-50 text-amber-800 border-amber-300',
  'In Process': 'bg-blue-50 text-blue-800 border-blue-300',
  'Pending with Employee': 'bg-indigo-50 text-indigo-800 border-indigo-300',
  Rechecking: 'bg-purple-50 text-purple-800 border-purple-300',
  'Pending from Client': 'bg-orange-50 text-orange-800 border-orange-300',
  'Pending from Department': 'bg-rose-50 text-rose-800 border-rose-300',
  'Pending for Approval': 'bg-yellow-50 text-yellow-800 border-yellow-400',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-300',
};
