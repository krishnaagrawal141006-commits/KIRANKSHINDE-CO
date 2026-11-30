import {
  ODS_WORKFLOW_BUNDLE,
  type OdsFormLink,
  type OdsWorkflowSheet,
} from '../data/ods_workflows_data.ts';

export type { OdsWorkflowSheet, OdsSection, OdsSectionItem, OdsFormLink } from '../data/ods_workflows_data.ts';

export const ODS_WORKFLOW_SHEETS: OdsWorkflowSheet[] = ODS_WORKFLOW_BUNDLE.sheets;

const SHEET_BY_ID = new Map<string, OdsWorkflowSheet>(
  ODS_WORKFLOW_SHEETS.map((sheet) => [sheet.id, sheet])
);

export const ODS_FORM_LINKS: OdsFormLink[] =
  SHEET_BY_ID.get('form_links')?.formLinks || [
    {
      purpose: 'Basic Details',
      url: 'https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQk5GR09BUVhSTVdEQlhJTUZLRDNINE0yRC4u',
    },
    {
      purpose: 'Check list for Income Tax Return - Details to be collected',
      url: 'https://forms.office.com/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAMAAC4DNplUQjY1WEtZRkxUNkNGQ1g3OUdYWjY5WEFINC4u',
    },
  ];

export function getAllOdsWorkflowSheets(): OdsWorkflowSheet[] {
  return ODS_WORKFLOW_SHEETS;
}

export function getOdsWorkflowSheetById(id: string): OdsWorkflowSheet | undefined {
  return SHEET_BY_ID.get(id);
}

/**
 * Resolves any FinSync master/client task to the matching ODS playbook sheet ID.
 */
export function resolveOdsWorkflowId(input: {
  taskName?: string | null;
  departmentName?: string | null;
  taskMasterId?: number | null;
  clientType?: 'regular' | 'new';
}): string {
  const name = String(input.taskName || '').toLowerCase();
  const dept = String(input.departmentName || '').toLowerCase();
  const tid = Number(input.taskMasterId || 0);

  if (name.includes('gstr 9c') || name.includes('gstr-9c') || tid === 137) {
    return 'gstr_9c';
  }
  if (name.includes('gstr 9') || name.includes('gstr-9') || name.includes('gstr 9a') || tid === 134) {
    return 'gstr_9';
  }
  if (name.includes('gstr 7') || name.includes('gstr-7') || name.includes('gst tds') || tid === 140 || tid === 141) {
    return 'gst_gstr7_and_7a';
  }
  if (
    name.includes('cmp 08') ||
    name.includes('cmp-08') ||
    name.includes('gstr 4') ||
    name.includes('gstr-4') ||
    name.includes('composition') ||
    tid === 138 ||
    tid === 139 ||
    tid === 143 ||
    tid === 144
  ) {
    return 'gst_cmp08_and_4';
  }
  if (
    name.includes('gstr 1') ||
    name.includes('gstr-1') ||
    name.includes('gstr 3b') ||
    name.includes('gstr-3b') ||
    name.includes('gst ') ||
    tid === 131 ||
    tid === 132 ||
    tid === 133 ||
    tid === 135 ||
    tid === 136 ||
    tid === 142
  ) {
    return 'gst_1_and_3b';
  }

  if (
    /\b(24q|26q|27q|27eq|tds|tcs|26as|15g|15h|tan)\b/i.test(name) ||
    tid === 1 ||
    tid === 3 ||
    tid === 5 ||
    tid === 13 ||
    tid === 23 ||
    tid === 24 ||
    tid === 25 ||
    tid === 26 ||
    tid === 27 ||
    tid === 45 ||
    tid === 52 ||
    tid === 53 ||
    tid === 54 ||
    tid === 121
  ) {
    return 'tds_returns';
  }

  if (
    name.includes('ptrc') ||
    name.includes('professional tax registration') ||
    name.includes('form iiib') ||
    tid === 148
  ) {
    return 'ptrc_returns';
  }
  if (name.includes('ptec') || name.includes('professional tax enrolment') || tid === 147) {
    return 'ptec_returns';
  }

  if (
    name.includes('non audit') ||
    name.includes('non-audit') ||
    tid === 10
  ) {
    return 'itr_non_audit';
  }

  if (
    name.includes('for audit') ||
    name.includes('tax audit') ||
    name.includes('statutory') ||
    name.includes('audit') ||
    name.includes('annual return filling') ||
    dept.includes('audit') ||
    tid === 11 ||
    tid === 43 ||
    tid === 68 ||
    tid === 35
  ) {
    return 'itr_audit';
  }

  if (
    name.includes('income tax') ||
    name.includes('itr') ||
    name.includes('advance tax') ||
    name.includes('account writing') ||
    name.includes('pan card') ||
    name.includes('assessment') ||
    name.includes('appeal') ||
    name.includes('rectification') ||
    name.includes('notice u/s') ||
    dept.includes('direct tax') ||
    dept.includes('accounting')
  ) {
    return 'itr_non_audit';
  }

  if (name.includes('form link') || name.includes('kyc')) {
    return 'form_links';
  }

  return input.clientType === 'new' ? 'total_task_list_nc' : 'total_task_list_rc';
}

export function resolveOdsWorkflowForTask(input: {
  taskName?: string | null;
  departmentName?: string | null;
  taskMasterId?: number | null;
  clientType?: 'regular' | 'new';
}): OdsWorkflowSheet {
  const id = resolveOdsWorkflowId(input);
  return SHEET_BY_ID.get(id) || ODS_WORKFLOW_SHEETS[1] || ODS_WORKFLOW_SHEETS[0];
}

export function buildWhatsAppChecklistMessage(input: {
  clientName: string;
  taskName: string;
  departmentName?: string | null;
  taskMasterId?: number | null;
  sheetId?: string | null;
  dueDate?: string | null;
  periodLabel?: string | null;
  uploadUrl: string;
  clientType?: 'regular' | 'new';
  customItems?: string[];
}): {
  sheet: OdsWorkflowSheet;
  checklistItems: string[];
  message: string;
} {
  const sheet =
    (input.sheetId ? SHEET_BY_ID.get(input.sheetId) : undefined) ||
    resolveOdsWorkflowForTask({
      taskName: input.taskName,
      departmentName: input.departmentName,
      taskMasterId: input.taskMasterId,
      clientType: input.clientType,
    });

  const checklistItems =
    Array.isArray(input.customItems) && input.customItems.length > 0
      ? input.customItems.map((item) => item.trim()).filter(Boolean)
      : sheet.clientDocumentsRequired;

  const periodPart = input.periodLabel ? ` (${input.periodLabel})` : '';
  const duePart = input.dueDate ? `\nTarget / Due Date: *${input.dueDate}*` : '';
  const checklistBlock =
    checklistItems.length > 0
      ? `\n\n*Documents / Details Required:*\n${checklistItems.map((item, idx) => `${idx + 1}. ${item}`).join('\n')}`
      : '';

  const isItrOrNew =
    sheet.id === 'itr_non_audit' ||
    sheet.id === 'itr_audit' ||
    sheet.id === 'total_task_list_nc' ||
    sheet.id === 'form_links' ||
    input.clientType === 'new';

  const basicForm = ODS_FORM_LINKS[0]?.url;
  const itrForm = ODS_FORM_LINKS[1]?.url;

  const formLines: string[] = [];
  if (input.clientType === 'new' || sheet.id === 'total_task_list_nc' || sheet.id === 'form_links') {
    if (basicForm) formLines.push(`Basic KYC Form: ${basicForm}`);
  }
  if (isItrOrNew && itrForm) {
    formLines.push(`ITR Checklist Form: ${itrForm}`);
  }
  const formsBlock = formLines.length > 0 ? `\n\n${formLines.join('\n')}` : '';

  const message =
    `Namaste ${input.clientName} Ji,\n\n` +
    `Greetings from *Kiran K. Shinde & Co.*\n` +
    `This is a polite data reminder for *${input.taskName}${periodPart}* (${sheet.sheetName}).` +
    `${duePart}` +
    `${checklistBlock}` +
    `\n\nPlease share these pending documents at your earliest via our secure Client Upload Desk:\n${input.uploadUrl}` +
    `${formsBlock}\n\n` +
    `Kindly reply with a confirmation date so we can keep your compliance filing on schedule.\n` +
    `Thank you,\n*CA Kiran K. Shinde & Co.*`;

  return { sheet, checklistItems, message };
}
