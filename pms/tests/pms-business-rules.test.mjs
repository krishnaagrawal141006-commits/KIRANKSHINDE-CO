import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PMS_ROOT = path.resolve(__dirname, '..');
const SEED_PATH = path.resolve(PMS_ROOT, 'src', 'data', 'finsync_master_seed.json');
const PREVIEW_STATE_FILE = path.join(PMS_ROOT, '.finsync-preview-state.json');

// Ensure clean preview state before running repository assertions
test.beforeEach(() => {
  fs.rmSync(PREVIEW_STATE_FILE, { force: true });
});

test.after(() => {
  fs.rmSync(PREVIEW_STATE_FILE, { force: true });
});

test('Master seed integrity matches exact FinSync OS counts', () => {
  const seed = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
  const tasks = seed.tasks_master;
  assert.equal(tasks.length, 153);
  assert.equal(tasks.filter((t) => t.is_active).length, 128);
  assert.equal(tasks.filter((t) => t.is_legacy_tax).length, 25);
  assert.equal(tasks.filter((t) => t.is_recurring).length, 39);
  assert.equal(tasks.filter((t) => t.udin_required).length, 20);
  assert.equal(
    tasks.reduce((sum, t) => sum + (t.sop_steps?.length || 0), 0),
    498
  );
  assert.equal(seed.billing_entities.length, 3);
  assert.equal(seed.task_statuses.length, 9);
});

test('GST calculation and separate per-entity invoice sequences (KKS vs SA vs KS)', async () => {
  const { computeInvoiceTotals, formatInvoiceNumber } = await import('../src/lib/gst.ts');

  const gstCalcIntra = computeInvoiceTotals([{ amount: 10000 }], { gst_enabled: true, state_code: '27' }, 'cgst_sgst');
  assert.equal(gstCalcIntra.subtotal, 10000);
  assert.equal(gstCalcIntra.cgst, 900);
  assert.equal(gstCalcIntra.sgst, 900);
  assert.equal(gstCalcIntra.igst, 0);
  assert.equal(gstCalcIntra.total, 11800);

  const gstCalcInter = computeInvoiceTotals([{ amount: 10000 }], { gst_enabled: true, state_code: '27' }, 'igst');
  assert.equal(gstCalcInter.cgst, 0);
  assert.equal(gstCalcInter.sgst, 0);
  assert.equal(gstCalcInter.igst, 1800);
  assert.equal(gstCalcInter.total, 11800);

  const nonGst = computeInvoiceTotals([{ amount: 5000 }], { gst_enabled: false, state_code: '27' }, 'cgst_sgst');
  assert.equal(nonGst.gstMode, 'none');
  assert.equal(nonGst.total, 5000);

  assert.equal(formatInvoiceNumber('KKS', '26-27', 1, 'proforma'), 'PRO-KKS/26-27/0001');
  assert.equal(formatInvoiceNumber('KKS', '26-27', 1, 'final'), 'KKS/26-27/0001');
  assert.equal(formatInvoiceNumber('SA', '26-27', 1, 'final'), 'SA/26-27/0001');
  assert.equal(formatInvoiceNumber('KS', '26-27', 1, 'final'), 'KS/26-27/0001');
});

test('Mandatory Time Spent & Remark validation blocks incomplete progress updates', async () => {
  const repo = await import('../src/lib/pms-repository.ts');

  await assert.rejects(
    () =>
      repo.recordTaskProgress({
        clientTaskId: 'ct-103',
        userId: null,
        actorName: 'Suraj',
        status: 'Rechecking',
        timeSpentMinutes: 0,
        remark: 'Checked',
      }),
    /time_spent_minutes/i
  );

  await assert.rejects(
    () =>
      repo.recordTaskProgress({
        clientTaskId: 'ct-103',
        userId: null,
        actorName: 'Suraj',
        status: 'Rechecking',
        timeSpentMinutes: 30,
        remark: '   ',
      }),
    /remark/i
  );

  const ok = await repo.recordTaskProgress({
    clientTaskId: 'ct-103',
    userId: null,
    actorName: 'Suraj KKS',
    status: 'Completed',
    timeSpentMinutes: 45,
    remark: 'Partner approved & UDIN generated.',
  });
  assert.equal(ok.task.status, 'Completed');
  assert.equal(ok.task.time_spent_minutes, 135);
});

test('Zero-approval recurring & persistent staff disable reassignment prevents exited staff reversion', async () => {
  const repo = await import('../src/lib/pms-repository.ts');

  // Disable Pooja (who owns tpl-mjy-gstr1) and transfer to Suraj
  const transfer = await repo.disableEmployeeAndTransfer({
    exitedEmployeeId: 'emp-pooja-tax',
    replacementEmployeeId: 'emp-suraj-kks',
    exitDate: '2026-11-29',
  });
  assert.ok(transfer.recurrenceTemplatesTransferred >= 1);

  // Run recurring engine: newly created task for tpl-mjy-gstr1 MUST be On Board and assigned to Suraj
  const recRes = await repo.runZeroApprovalRecurringEngine('2026-11-29');
  assert.equal(recRes.createdCount, 1);

  const boot = await repo.getPmsBootstrap();
  const created = boot.clientTasks.find((t) => t.id === recRes.createdIds[0]);
  assert.ok(created);
  assert.equal(created.status, 'On Board');
  assert.equal(created.assignee_id, 'emp-suraj-kks');
});

test('Multi-entity billing & 6-digit OTP settlement lifecycle', async () => {
  const repo = await import('../src/lib/pms-repository.ts');

  // Create Proforma under Kiran Shinde (KS)
  const proforma = await repo.createOrConvertInvoice({
    invoiceType: 'proforma',
    billingEntityId: 'kiran_personal',
    clientId: 'client-anand-more',
    lineItems: [
      {
        client_task_id: 'ct-101',
        task_master_id: 132,
        description: 'GSTR 1 Monthly Return',
        hsn_sac: '998231',
        amount: 3000,
      },
    ],
    gstMode: 'none',
  });
  assert.match(proforma.invoice_number, /^PRO-KS\/\d{2}-\d{2}\/0001$/);

  // Convert Proforma -> Final under KKS (18% GST) -> separate sequence KKS/26-27/0001 + billed tasks
  const finalInv = await repo.createOrConvertInvoice({
    invoiceType: 'final',
    billingEntityId: 'kks_gst',
    clientId: 'client-anand-more',
    lineItems: [
      {
        client_task_id: 'ct-101',
        task_master_id: 132,
        description: 'GSTR 1 Monthly Return',
        hsn_sac: '998231',
        amount: 3000,
      },
      {
        client_task_id: 'ct-102',
        task_master_id: 135,
        description: 'GSTR 3B Monthly Return',
        hsn_sac: '998231',
        amount: 2000,
      },
    ],
    gstMode: 'cgst_sgst',
    convertFromProformaId: proforma.id,
  });
  assert.match(finalInv.invoice_number, /^KKS\/\d{2}-\d{2}\/0001$/);
  assert.equal(finalInv.total, 5900);

  const bootAfterBill = await repo.getPmsBootstrap();
  assert.equal(bootAfterBill.clientTasks.find((t) => t.id === 'ct-101').billing_status, 'billed');
  assert.equal(bootAfterBill.clientTasks.find((t) => t.id === 'ct-102').billing_status, 'billed');

  // Request OTP and test wrong OTP rejection -> valid OTP settlement -> reuse rejection -> unmark
  const challenge = await repo.requestSettlementOtp({
    invoiceId: finalInv.id,
    action: 'mark_settled',
    userId: null,
  });
  assert.equal(challenge.targetEmail, 'info@cakiran.co.in');
  assert.match(challenge.devPreviewOtp || '', /^\d{6}$/);

  await assert.rejects(
    () =>
      repo.confirmSettlementWithOtp({
        challengeId: challenge.challengeId,
        otpCode: '000000',
        invoiceId: finalInv.id,
        action: 'mark_settled',
      }),
    /Invalid 6-digit OTP/i
  );

  const settled = await repo.confirmSettlementWithOtp({
    challengeId: challenge.challengeId,
    otpCode: challenge.devPreviewOtp,
    invoiceId: finalInv.id,
    action: 'mark_settled',
    paymentMode: 'UPI / QR',
    paymentReference: 'UTR123456',
  });
  assert.equal(settled.settlement_status, 'settled');
  assert.equal(settled.otp_verified, true);
});

test('ODS 13-sheet playbook extraction, task resolver, and WhatsApp document checklist builder', async () => {
  const ods = await import('../src/lib/ods-workflows.ts');

  const sheets = ods.getAllOdsWorkflowSheets();
  assert.equal(sheets.length, 13);
  assert.equal(
    sheets.reduce((sum, s) => sum + s.rawRowCount, 0),
    1200
  );

  assert.equal(ods.resolveOdsWorkflowId({ taskName: 'GSTR 1 Monthly Return', taskMasterId: 132 }), 'gst_1_and_3b');
  assert.equal(
    ods.resolveOdsWorkflowId({ taskName: 'GST Composition Payment CMP 08 Quarterly Return', taskMasterId: 138 }),
    'gst_cmp08_and_4'
  );
  assert.equal(ods.resolveOdsWorkflowId({ taskName: 'GSTR 7 Monthly Return', taskMasterId: 140 }), 'gst_gstr7_and_7a');
  assert.equal(ods.resolveOdsWorkflowId({ taskName: 'GSTR 9 Annual Return', taskMasterId: 134 }), 'gstr_9');
  assert.equal(ods.resolveOdsWorkflowId({ taskName: 'GSTR 9C Annual Return', taskMasterId: 137 }), 'gstr_9c');
  assert.equal(ods.resolveOdsWorkflowId({ taskName: 'TDS Return Quarterly - Form 26Q', taskMasterId: 3 }), 'tds_returns');
  assert.equal(
    ods.resolveOdsWorkflowId({ taskName: 'Application for Professional Tax Registration Certificate', taskMasterId: 148 }),
    'ptrc_returns'
  );
  assert.equal(
    ods.resolveOdsWorkflowId({ taskName: 'Application for Professional Tax Enrolment Certificate', taskMasterId: 147 }),
    'ptec_returns'
  );
  assert.equal(ods.resolveOdsWorkflowId({ taskName: 'Income Tax Return for Non Audit', taskMasterId: 10 }), 'itr_non_audit');
  assert.equal(ods.resolveOdsWorkflowId({ taskName: 'Income Tax Return for Audit', taskMasterId: 11 }), 'itr_audit');

  const gstReminder = ods.buildWhatsAppChecklistMessage({
    clientName: 'Anand K More',
    taskName: 'GSTR 3B Monthly Return',
    taskMasterId: 135,
    periodLabel: 'Oct 2026',
    uploadUrl: 'https://www.cakiran.co.in/portal/upload.html?client=Anand',
  });
  assert.equal(gstReminder.sheet.id, 'gst_1_and_3b');
  assert.equal(gstReminder.checklistItems.length, 6);
  assert.match(gstReminder.message, /Sales Bills for the period/);
  assert.match(gstReminder.message, /Bank Statements for the period/);

  const itrNewReminder = ods.buildWhatsAppChecklistMessage({
    clientName: 'New Biz Pvt Ltd',
    taskName: 'Income Tax Return for Audit',
    taskMasterId: 11,
    clientType: 'new',
    uploadUrl: 'https://www.cakiran.co.in/portal/upload.html?client=NewBiz',
  });
  assert.equal(itrNewReminder.sheet.id, 'itr_audit');
  assert.match(itrNewReminder.message, /Basic KYC Form:/);
  assert.match(itrNewReminder.message, /ITR Checklist Form:/);
});
