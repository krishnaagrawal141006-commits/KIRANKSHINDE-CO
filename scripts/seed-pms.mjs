#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const SEED_PATH = path.join(ROOT, 'supabase', 'seed', 'finsync_master_seed.json');
const ODS_SEED_PATH = path.join(ROOT, 'supabase', 'seed', 'ods_workflows.json');
const SQL_OUT_PATH = path.join(ROOT, 'supabase', 'migrations', '002_seed_master_data.sql');
const ODS_SQL_OUT_PATH = path.join(ROOT, 'supabase', 'migrations', '005_seed_ods_workflows.sql');

function resolveOdsWorkflowId(task) {
  const name = String(task.name || '').toLowerCase();
  const dept = String(task.department_name || '').toLowerCase();
  const tid = Number(task.task_id || 0);
  if (name.includes('gstr 9c') || name.includes('gstr-9c') || tid === 137) return 'gstr_9c';
  if (name.includes('gstr 9') || name.includes('gstr-9') || name.includes('gstr 9a') || tid === 134) return 'gstr_9';
  if (name.includes('gstr 7') || name.includes('gstr-7') || name.includes('gst tds') || tid === 140 || tid === 141) return 'gst_gstr7_and_7a';
  if (name.includes('cmp 08') || name.includes('cmp-08') || name.includes('gstr 4') || name.includes('gstr-4') || name.includes('composition') || [138, 139, 143, 144].includes(tid)) return 'gst_cmp08_and_4';
  if (name.includes('gstr 1') || name.includes('gstr-1') || name.includes('gstr 3b') || name.includes('gstr-3b') || name.includes('gst ') || [131, 132, 133, 135, 136, 142].includes(tid)) return 'gst_1_and_3b';
  if (/\b(24q|26q|27q|27eq|tds|tcs|26as|15g|15h|tan)\b/i.test(name) || [1, 3, 5, 13, 23, 24, 25, 26, 27, 45, 52, 53, 54, 121].includes(tid)) return 'tds_returns';
  if (name.includes('ptrc') || name.includes('professional tax registration') || name.includes('form iiib') || tid === 148) return 'ptrc_returns';
  if (name.includes('ptec') || name.includes('professional tax enrolment') || tid === 147) return 'ptec_returns';
  if (name.includes('non audit') || name.includes('non-audit') || tid === 10) return 'itr_non_audit';
  if (name.includes('for audit') || name.includes('tax audit') || name.includes('statutory') || name.includes('audit') || name.includes('annual return filling') || dept.includes('audit') || [11, 43, 68, 35].includes(tid)) return 'itr_audit';
  if (name.includes('income tax') || name.includes('itr') || name.includes('advance tax') || name.includes('account writing') || name.includes('pan card') || name.includes('assessment') || name.includes('appeal') || name.includes('rectification') || name.includes('notice u/s') || dept.includes('direct tax') || dept.includes('accounting')) return 'itr_non_audit';
  if (name.includes('form link') || name.includes('kyc')) return 'form_links';
  return 'total_task_list_rc';
}

const ENTITY_PREFIX_MAP = {
  kks_gst: { prefix: 'KKS', gstin: null, state_code: '27', upi_id: '7506647791@hdfcbank' },
  shinde_assoc: { prefix: 'SA', gstin: null, state_code: '27', upi_id: '7506647791@hdfcbank' },
  kiran_personal: { prefix: 'KS', gstin: null, state_code: '27', upi_id: '7506647791@hdfcbank' },
};

function loadEnvFiles() {
  const candidates = [
    path.join(ROOT, '.env.local'),
    path.join(ROOT, '.env'),
    path.join(ROOT, 'pms', '.env.local'),
    path.join(ROOT, 'pms', '.env'),
  ];
  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const k = trimmed.slice(0, eq).trim();
      let v = trimmed.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

function sqlString(value) {
  if (value === null || value === undefined) return 'NULL';
  return `'${String(value).replace(/'/g, "''")}'`;
}

function computeStats(seed) {
  const tasks = seed.tasks_master || [];
  const totalSopSteps = tasks.reduce((sum, item) => sum + (item.sop_steps?.length || 0), 0);
  const departments = {};
  for (const t of tasks) {
    departments[t.department_name] = (departments[t.department_name] || 0) + 1;
  }
  return {
    totalTasks: tasks.length,
    activeTasks: tasks.filter((t) => t.is_active).length,
    legacyTasks: tasks.filter((t) => t.is_legacy_tax).length,
    recurringTasks: tasks.filter((t) => t.is_recurring).length,
    monthlyTasks: tasks.filter((t) => t.frequency === 'monthly').length,
    quarterlyTasks: tasks.filter((t) => t.frequency === 'quarterly').length,
    yearlyTasks: tasks.filter((t) => t.frequency === 'yearly').length,
    udinTasks: tasks.filter((t) => t.udin_required).length,
    totalSopSteps,
    billingEntities: (seed.billing_entities || []).length,
    statuses: (seed.task_statuses || []).length,
    departments,
  };
}

function assertSeedIntegrity(seed, stats) {
  const expected = seed.meta || {};
  const checks = [
    ['total_tasks', stats.totalTasks, expected.total_tasks ?? 153],
    ['active_modern_tasks', stats.activeTasks, expected.active_modern_tasks ?? 128],
    ['legacy_tax_tasks', stats.legacyTasks, expected.legacy_tax_tasks ?? 25],
    ['recurring_tasks', stats.recurringTasks, expected.recurring_tasks ?? 39],
    ['udin_tasks', stats.udinTasks, expected.udin_tasks ?? 20],
    ['total_sop_steps', stats.totalSopSteps, expected.total_sop_steps ?? 498],
    ['billing_entities', stats.billingEntities, 3],
    ['task_statuses', stats.statuses, 9],
  ];
  for (const [label, actual, want] of checks) {
    if (actual !== want) {
      throw new Error(`Seed integrity check failed for ${label}: expected ${want}, got ${actual}`);
    }
  }
}

function generateSqlMigration(seed, stats) {
  const entityRows = seed.billing_entities.map((entity) => {
    const extra = ENTITY_PREFIX_MAP[entity.id] || { prefix: entity.id.toUpperCase().slice(0, 4), gstin: null, state_code: '27', upi_id: null };
    return `  (${sqlString(entity.id)}, ${sqlString(entity.name)}, ${sqlString(extra.prefix)}, ${Boolean(entity.gst_enabled)}, ${sqlString(extra.gstin)}, ${sqlString(extra.state_code)}, ${Boolean(entity.default)}, ${sqlString(extra.upi_id)})`;
  });

  const seqRows = [];
  for (const entity of seed.billing_entities) {
    seqRows.push(`  (${sqlString(entity.id)}, 'proforma', '26-27', 0)`);
    seqRows.push(`  (${sqlString(entity.id)}, 'final', '26-27', 0)`);
  }

  const taskRows = seed.tasks_master.map((t) => {
    const sopJson = JSON.stringify(t.sop_steps || []);
    return `  (${Number(t.task_id)}, ${sqlString(t.name)}, ${Number(t.department_id)}, ${sqlString(t.department_name)}, ${Boolean(t.is_recurring)}, ${sqlString(t.frequency)}, ${sqlString(t.hsn_sac || '998232')}, ${Boolean(t.udin_required)}, ${Boolean(t.is_active)}, ${Boolean(t.is_legacy_tax)}, ${sqlString(sopJson)}::jsonb)`;
  });

  return `-- FinSync OS — Seed Data from finsync_master_seed.json
-- Generated automatically by scripts/seed-pms.mjs --emit-sql
-- Exact verified totals: ${stats.totalTasks} tasks (${stats.activeTasks} active, ${stats.legacyTasks} legacy, ${stats.recurringTasks} recurring, ${stats.udinTasks} UDIN), ${stats.totalSopSteps} SOP steps, ${stats.billingEntities} billing entities.

insert into public.billing_entities (id, name, prefix, gst_enabled, gstin, state_code, "default", upi_id)
values
${entityRows.join(',\n')}
on conflict (id) do update set
  name = excluded.name,
  prefix = excluded.prefix,
  gst_enabled = excluded.gst_enabled,
  state_code = excluded.state_code,
  "default" = excluded."default",
  upi_id = coalesce(public.billing_entities.upi_id, excluded.upi_id),
  updated_at = now();

insert into public.billing_sequences (billing_entity_id, invoice_type, fy_code, last_number)
values
${seqRows.join(',\n')}
on conflict (billing_entity_id, invoice_type, fy_code) do nothing;

insert into public.tasks_master (
  id, name, department_id, department_name, is_recurring, frequency,
  hsn_sac, udin_required, is_active, is_legacy_tax, sop_steps
)
values
${taskRows.join(',\n')}
on conflict (id) do update set
  name = excluded.name,
  department_id = excluded.department_id,
  department_name = excluded.department_name,
  is_recurring = excluded.is_recurring,
  frequency = excluded.frequency,
  hsn_sac = excluded.hsn_sac,
  udin_required = excluded.udin_required,
  is_active = excluded.is_active,
  is_legacy_tax = excluded.is_legacy_tax,
  sop_steps = excluded.sop_steps,
  updated_at = now();

-- Post-seed assertion block
do $$
declare
  v_tasks integer;
  v_steps integer;
  v_entities integer;
begin
  select count(*), coalesce(sum(jsonb_array_length(sop_steps)), 0)
    into v_tasks, v_steps
    from public.tasks_master;
  select count(*) into v_entities from public.billing_entities;

  if v_tasks <> ${stats.totalTasks} or v_steps <> ${stats.totalSopSteps} or v_entities <> ${stats.billingEntities} then
    raise exception 'Seed count mismatch: tasks=% (want ${stats.totalTasks}), steps=% (want ${stats.totalSopSteps}), entities=% (want ${stats.billingEntities})', v_tasks, v_steps, v_entities;
  end if;
end
$$;
`;
}

function generateOdsSqlMigration(odsSeed, masterSeed) {
  const sheets = odsSeed.sheets || [];
  const rows = sheets.map((s) => {
    return `  (${sqlString(s.id)}, ${Number(s.sheetIndex)}, ${sqlString(s.sheetName)}, ${sqlString(s.title)}, ${sqlString(s.note)}, ${sqlString(JSON.stringify(s.portalUrls || []))}::jsonb, ${sqlString(JSON.stringify(s.formLinks || []))}::jsonb, ${sqlString(JSON.stringify(s.clientDocumentsRequired || []))}::jsonb, ${sqlString(JSON.stringify(s.closingDeliverables || []))}::jsonb, ${sqlString(JSON.stringify(s.internalControls || []))}::jsonb, ${sqlString(JSON.stringify(s.sections || []))}::jsonb, ${Number(s.rawRowCount || 0)})`;
  });

  const taskUpdates = (masterSeed.tasks_master || []).map(
    (t) => `update public.tasks_master set ods_workflow_id = ${sqlString(resolveOdsWorkflowId(t))} where id = ${Number(t.task_id)};`
  );

  return `-- FinSync OS — 005: Seed all 13 ODS Workflow Sheets & Link to 153 Master Tasks
-- Generated automatically by scripts/seed-pms.mjs --emit-sql
-- Source: ${odsSeed.meta?.source_file || 'Work_Flow_Process_and_Questions_updated_on_20_10_2021.ods'} (${sheets.length} sheets, ${odsSeed.meta?.total_rows_across_sheets || 0} rows)

insert into public.ods_workflow_templates (
  id, sheet_index, sheet_name, title, note, portal_urls, form_links,
  client_documents_required, closing_deliverables, internal_controls, sections, raw_row_count
)
values
${rows.join(',\n')}
on conflict (id) do update set
  sheet_index = excluded.sheet_index,
  sheet_name = excluded.sheet_name,
  title = excluded.title,
  note = excluded.note,
  portal_urls = excluded.portal_urls,
  form_links = excluded.form_links,
  client_documents_required = excluded.client_documents_required,
  closing_deliverables = excluded.closing_deliverables,
  internal_controls = excluded.internal_controls,
  sections = excluded.sections,
  raw_row_count = excluded.raw_row_count,
  updated_at = now();

${taskUpdates.join('\n')}

do $$
declare
  v_sheets integer;
  v_linked integer;
begin
  select count(*) into v_sheets from public.ods_workflow_templates;
  select count(*) into v_linked from public.tasks_master where ods_workflow_id is not null;
  if v_sheets <> ${sheets.length} or v_linked <> ${(masterSeed.tasks_master || []).length} then
    raise exception 'ODS seed mismatch: sheets=% (want ${sheets.length}), linked_tasks=% (want ${(masterSeed.tasks_master || []).length})', v_sheets, v_linked;
  end if;
end
$$;
`;
}

async function seedViaSupabaseRest(seed, odsSeed) {
  loadEnvFiles();
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      'Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY. Set them in environment or pms/.env.local, or run supabase/migrations/001..003 in Supabase SQL Editor.'
    );
  }

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=minimal',
  };

  // 1. Seed billing_entities (sequential entity prefixes: KKS, SA, KS)
  const entitiesPayload = seed.billing_entities.map((e) => {
    const extra = ENTITY_PREFIX_MAP[e.id] || { prefix: e.id.toUpperCase().slice(0, 4), state_code: '27' };
    return {
      id: e.id,
      name: e.name,
      prefix: extra.prefix,
      gst_enabled: Boolean(e.gst_enabled),
      gstin: extra.gstin || null,
      state_code: extra.state_code,
      default: Boolean(e.default),
      upi_id: extra.upi_id || null,
    };
  });

  let res = await fetch(`${supabaseUrl}/rest/v1/billing_entities`, {
    method: 'POST',
    headers,
    body: JSON.stringify(entitiesPayload),
  });
  if (!res.ok) {
    throw new Error(`Failed seeding billing_entities (${res.status}): ${await res.text()}`);
  }

  // 2. Seed initial sequences if missing
  const seqPayload = [];
  for (const e of seed.billing_entities) {
    seqPayload.push({ billing_entity_id: e.id, invoice_type: 'proforma', fy_code: '26-27', last_number: 0 });
    seqPayload.push({ billing_entity_id: e.id, invoice_type: 'final', fy_code: '26-27', last_number: 0 });
  }
  res = await fetch(`${supabaseUrl}/rest/v1/billing_sequences`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify(seqPayload),
  });
  if (!res.ok) {
    throw new Error(`Failed seeding billing_sequences (${res.status}): ${await res.text()}`);
  }

  // 2.5. Seed 13 ODS workflow templates (when migration 004 exists)
  let odsSeededLive = false;
  if (odsSeed?.sheets?.length) {
    const odsPayload = odsSeed.sheets.map((s) => ({
      id: s.id,
      sheet_index: Number(s.sheetIndex),
      sheet_name: s.sheetName,
      title: s.title,
      note: s.note || null,
      portal_urls: s.portalUrls || [],
      form_links: s.formLinks || [],
      client_documents_required: s.clientDocumentsRequired || [],
      closing_deliverables: s.closingDeliverables || [],
      internal_controls: s.internalControls || [],
      sections: s.sections || [],
      raw_row_count: Number(s.rawRowCount || 0),
    }));
    res = await fetch(`${supabaseUrl}/rest/v1/ods_workflow_templates`, {
      method: 'POST',
      headers,
      body: JSON.stringify(odsPayload),
    });
    if (res.ok) {
      odsSeededLive = true;
    } else {
      console.warn(`Skipped ods_workflow_templates upsert (${res.status}) — run migration 004 first.`);
    }
  }

  // 3. Seed tasks_master in batches of 50
  const taskPayload = seed.tasks_master.map((t) => ({
    id: Number(t.task_id),
    name: t.name,
    department_id: Number(t.department_id),
    department_name: t.department_name,
    is_recurring: Boolean(t.is_recurring),
    frequency: t.frequency || null,
    hsn_sac: t.hsn_sac || '998232',
    udin_required: Boolean(t.udin_required),
    is_active: Boolean(t.is_active),
    is_legacy_tax: Boolean(t.is_legacy_tax),
    sop_steps: t.sop_steps || [],
    ...(odsSeededLive ? { ods_workflow_id: resolveOdsWorkflowId(t) } : {}),
  }));

  for (let i = 0; i < taskPayload.length; i += 50) {
    const batch = taskPayload.slice(i, i + 50);
    res = await fetch(`${supabaseUrl}/rest/v1/tasks_master`, {
      method: 'POST',
      headers,
      body: JSON.stringify(batch),
    });
    if (!res.ok) {
      throw new Error(`Failed seeding tasks_master batch ${i} (${res.status}): ${await res.text()}`);
    }
  }

  // 4. Verify live rows
  const verifyRes = await fetch(`${supabaseUrl}/rest/v1/tasks_master?select=id,is_active,is_legacy_tax,sop_steps`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
  });
  if (!verifyRes.ok) {
    throw new Error(`Failed verifying tasks_master (${verifyRes.status})`);
  }
  const rows = await verifyRes.json();
  const liveSteps = rows.reduce((sum, r) => sum + (Array.isArray(r.sop_steps) ? r.sop_steps.length : 0), 0);
  console.log(`LIVE SEED VERIFIED: tasks=${rows.length}, active=${rows.filter((r) => r.is_active).length}, legacy=${rows.filter((r) => r.is_legacy_tax).length}, sop_steps=${liveSteps}`);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const raw = fs.readFileSync(SEED_PATH, 'utf8');
  const seed = JSON.parse(raw);
  const odsSeed = fs.existsSync(ODS_SEED_PATH) ? JSON.parse(fs.readFileSync(ODS_SEED_PATH, 'utf8')) : null;
  const stats = computeStats(seed);
  if (odsSeed) {
    if ((odsSeed.sheets || []).length !== 13) {
      throw new Error(`ODS seed check failed: expected 13 sheets, got ${(odsSeed.sheets || []).length}`);
    }
    stats.odsSheets = odsSeed.sheets.length;
    stats.odsTotalRows = odsSeed.meta?.total_rows_across_sheets || 0;
  }
  assertSeedIntegrity(seed, stats);

  if (args.has('--emit-sql')) {
    const sql = generateSqlMigration(seed, stats);
    fs.writeFileSync(SQL_OUT_PATH, sql, 'utf8');
    console.log(`Emitted ${SQL_OUT_PATH} (${sql.length} bytes)`);
    if (odsSeed) {
      const odsSql = generateOdsSqlMigration(odsSeed, seed);
      fs.writeFileSync(ODS_SQL_OUT_PATH, odsSql, 'utf8');
      console.log(`Emitted ${ODS_SQL_OUT_PATH} (${odsSql.length} bytes)`);
    }
  }

  if (args.has('--dry-run') || args.has('--emit-sql')) {
    console.log('SEED VERIFICATION PASSED:', JSON.stringify(stats, null, 2));
    if (!args.has('--live')) return;
  }

  await seedViaSupabaseRest(seed, odsSeed);
}

main().catch((err) => {
  console.error('Seed script failed:', err.message);
  process.exit(1);
});
