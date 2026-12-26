#!/usr/bin/env node
/**
 * Füllt DEMOCompany (oder SEED_TENANT_ID) mit Beispiel-Daten für die Vorführung.
 * Ergänzt den bestehenden Nordbau-Lebenszyklus-Seed um alle bisher leeren
 * UI-Module. Idempotent. Überschreibt weder Locale/Währung noch Passwörter.
 *
 *   SEED_TENANT_ID=<uuid> node scripts/seed-demo-company-full.mjs
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";

function readRuntimeDatabaseUrl(config) {
  return (config?.database ?? config?.supabase)?.databaseUrl?.trim() ?? null;
}

const TENANT_ID = (process.env.SEED_TENANT_ID || "1161648c-b110-42d9-9e3b-8736ff95ffb1").trim();

function resolveDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.env.SUPABASE_DB_URL) return process.env.SUPABASE_DB_URL;
  try {
    const cfg = JSON.parse(readFileSync(path.join(process.cwd(), "data", "runtime-config.json"), "utf8"));
    return readRuntimeDatabaseUrl(cfg);
  } catch {
    return null;
  }
}

const DATABASE_URL = resolveDatabaseUrl();
if (!DATABASE_URL) {
  console.error("Keine DATABASE_URL (env oder data/runtime-config.json).");
  process.exit(1);
}

const client = new Client({ connectionString: DATABASE_URL, application_name: "easy_erp_seed_demo_full" });
const NOW = new Date();
const counters = {};
const failures = [];
const columnCache = new Map();

function bump(key) {
  counters[key] = (counters[key] || 0) + 1;
}
function ident(name) {
  return `"${String(name).replace(/"/g, '""')}"`;
}
function qualified(schema, table) {
  return `${ident(schema)}.${ident(table)}`;
}
function isoDate(d) {
  return d.toISOString().slice(0, 10);
}
function addDays(n, base = NOW) {
  const d = new Date(base);
  d.setDate(d.getDate() + n);
  return d;
}
function workdaysBack(n) {
  const d = new Date(NOW);
  let left = n;
  while (left > 0) {
    d.setDate(d.getDate() - 1);
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) left -= 1;
  }
  return d;
}

async function getColumns(schema, table) {
  const key = `${schema}.${table}`;
  if (columnCache.has(key)) return columnCache.get(key);
  const { rows } = await client.query(
    `select column_name from information_schema.columns where table_schema = $1 and table_name = $2`,
    [schema, table],
  );
  const set = new Set(rows.map((r) => r.column_name));
  columnCache.set(key, set);
  return set;
}

async function ensureExists(schema, table, match, extra = {}) {
  const matchKeys = Object.keys(match);
  const where = matchKeys.map((k, i) => `${ident(k)} = $${i + 1}`).join(" and ");
  const sel = await client.query(
    `select 1 from ${qualified(schema, table)} where ${where} limit 1`,
    matchKeys.map((k) => match[k]),
  );
  if (sel.rows[0]) return false;
  const cols = await getColumns(schema, table);
  const row = { ...match, ...extra };
  const useKeys = Object.keys(row).filter((k) => cols.has(k));
  await client.query(
    `insert into ${qualified(schema, table)} (${useKeys.map(ident).join(", ")}) values (${useKeys.map((_, i) => `$${i + 1}`).join(", ")})`,
    useKeys.map((k) => row[k]),
  );
  bump(`${schema}.${table}`);
  return true;
}

async function ensureRow(schema, table, match, extra = {}, idColumn = "id") {
  const matchKeys = Object.keys(match);
  const where = matchKeys.map((k, i) => `${ident(k)} = $${i + 1}`).join(" and ");
  const sel = await client.query(
    `select ${ident(idColumn)} as id from ${qualified(schema, table)} where ${where} limit 1`,
    matchKeys.map((k) => match[k]),
  );
  if (sel.rows[0]) return sel.rows[0].id;

  const cols = await getColumns(schema, table);
  const row = { ...match, ...extra };
  const useKeys = Object.keys(row).filter((k) => cols.has(k));
  const colSql = useKeys.map(ident).join(", ");
  const placeholders = useKeys.map((_, i) => `$${i + 1}`).join(", ");
  const ins = await client.query(
    `insert into ${qualified(schema, table)} (${colSql}) values (${placeholders}) returning ${ident(idColumn)} as id`,
    useKeys.map((k) => row[k]),
  );
  bump(`${schema}.${table}`);
  return ins.rows[0].id;
}

async function ensureRowFresh(schema, table, match, extra = {}, idColumn = "id") {
  const id = await ensureRow(schema, table, match, extra, idColumn);
  const cols = await getColumns(schema, table);
  const updates = Object.entries(extra).filter(([k]) => cols.has(k));
  if (updates.length === 0) return id;
  const matchKeys = Object.keys(match);
  const setSql = updates.map(([k], i) => `${ident(k)} = $${i + 1}`).join(", ");
  const whereSql = matchKeys.map((k, i) => `${ident(k)} = $${updates.length + i + 1}`).join(" and ");
  await client.query(`update ${qualified(schema, table)} set ${setSql} where ${whereSql}`, [
    ...updates.map(([, v]) => v),
    ...matchKeys.map((k) => match[k]),
  ]);
  return id;
}

async function section(name, fn) {
  try {
    await fn();
    console.error(`[ok] ${name}`);
  } catch (e) {
    const msg = e?.message ?? String(e);
    failures.push({ name, msg });
    console.error(`[fail] ${name}: ${msg}`);
  }
}

async function loadContext() {
  const { rows: tenantRows } = await client.query(`select id, name from public.tenants where id = $1`, [TENANT_ID]);
  if (!tenantRows[0]) throw new Error(`Mandant ${TENANT_ID} nicht gefunden`);

  const { rows: users } = await client.query(
    `select p.id, p.display_name, u.email
       from public.profiles p
       left join auth.users u on u.id = p.id
      where p.tenant_id = $1 or p.active_tenant_id = $1
      order by p.display_name`,
    [TENANT_ID],
  );
  // Demo-Daten gehören dem Demo-Konto, nicht dem alphabetisch ersten Profil
  // (sonst stehen echte Personen als Besitzer in Vertrieb und Aufgaben).
  const actorEmail = (process.env.DEMO_ACTOR_EMAIL || "m.brandt@testfirma.example").trim().toLowerCase();
  const actorId = users.find((u) => (u.email ?? "").toLowerCase() === actorEmail)?.id ?? users[0]?.id;
  if (!actorId) throw new Error("Kein Profil im Mandanten");

  const { rows: employees } = await client.query(
    `select id, code, first_name, last_name, email, department_id, location_id
       from public.hr_core_employees where tenant_id = $1 order by code nulls last, last_name`,
    [TENANT_ID],
  );
  const { rows: projects } = await client.query(
    `select id, code, name from public.projects where tenant_id = $1 order by code`,
    [TENANT_ID],
  );
  const { rows: customers } = await client.query(
    `select id, name from finance.customers where tenant_id = $1 order by name`,
    [TENANT_ID],
  );
  const { rows: vendors } = await client.query(
    `select id, name from finance.vendors where tenant_id = $1 order by name`,
    [TENANT_ID],
  );
  const { rows: orders } = await client.query(
    `select id from finance.orders where tenant_id = $1 order by created_at`,
    [TENANT_ID],
  );
  const { rows: deliveryNotes } = await client.query(
    `select id from finance.delivery_notes where tenant_id = $1 order by created_at`,
    [TENANT_ID],
  );
  const { rows: financeInvoices } = await client.query(
    `select id from finance.invoices where tenant_id = $1 order by created_at`,
    [TENANT_ID],
  );
  const { rows: apOpen } = await client.query(
    `select id, vendor_id, total_minor, currency_code
       from public.finance_accounts_payable
      where tenant_id = $1 and status in ('open','partially_paid','draft') and total_minor > 0
      order by created_at desc
      limit 8`,
    [TENANT_ID],
  );
  const { rows: legalEntities } = await client.query(
    `select id, name from public.hr_core_legal_entities where tenant_id = $1 order by is_primary desc`,
    [TENANT_ID],
  );
  const { rows: departments } = await client.query(
    `select id, name from public.departments where tenant_id = $1`,
    [TENANT_ID],
  );
  const { rows: locations } = await client.query(
    `select id, name from public.locations where tenant_id = $1`,
    [TENANT_ID],
  );
  const { rows: warehouses } = await client.query(
    `select id, name from inventory.warehouses where tenant_id = $1`,
    [TENANT_ID],
  );

  const coded = employees.filter((e) => e.code);
  return {
    tenantName: tenantRows[0].name,
    users,
    actorId,
    employees,
    coded,
    projects,
    customers,
    vendors,
    orders,
    deliveryNotes,
    financeInvoices,
    apOpen,
    legalEntityId: legalEntities[0]?.id ?? null,
    departments,
    locations,
    warehouses,
  };
}

async function seedPlus(ctx) {
  const addons = ["hr_plus", "finance_plus", "projects_plus", "email_plus", "templates_plus", "self_hosted_enterprise"];
  for (const addonId of addons) {
    await ensureRowFresh(
      "public",
      "plus_entitlements",
      { tenant_id: TENANT_ID, addon_id: addonId },
      {
        status: "active",
        seat_count: Math.max(ctx.users.length, 5),
        valid_from: isoDate(addDays(-30)) + "T00:00:00Z",
        valid_until: isoDate(addDays(400)) + "T00:00:00Z",
      },
    );
    if (addonId === "self_hosted_enterprise") continue;
    for (const u of ctx.users) {
      await ensureRow("public", "plus_seat_assignments", {
        tenant_id: TENANT_ID,
        addon_id: addonId,
        user_id: u.id,
      });
    }
  }
}

async function seedBranding() {
  await client.query(
    `update core.company_branding
        set display_name = $2
      where tenant_id = $1 and display_name is distinct from $2`,
    [TENANT_ID, "DEMOCompany"],
  );
}

async function seedBank(ctx) {
  await ensureRowFresh(
    "public",
    "company_bank_accounts",
    { tenant_id: TENANT_ID, code: "KZT-MAIN" },
    {
      legal_entity_id: null,
      location_id: null,
      account_label: "Hauptkonto KZT",
      account_holder: "DEMOCompany",
      bank_name: "Halyk Bank",
      iban: "KZ563190000012345678",
      bic: "HSBKKZKX",
      currency_code: "KZT",
      country_code: "KZ",
      account_purpose: "operating",
      is_active: true,
      is_primary_company: true,
      is_primary_legal_entity: false,
      is_primary_location: false,
      sort_order: 10,
      notes: "Betriebsmittelkonto für die Vorführung",
    },
  );
  await ensureRowFresh(
    "public",
    "company_bank_accounts",
    { tenant_id: TENANT_ID, code: "EUR-COR" },
    {
      legal_entity_id: ctx.legalEntityId,
      location_id: null,
      account_label: "EUR Korrespondenzkonto",
      account_holder: "DEMOCompany",
      bank_name: "Deutsche Bank",
      iban: "DE89370400440532013000",
      bic: "DEUTDEFFXXX",
      currency_code: "EUR",
      country_code: "DE",
      account_purpose: "international",
      is_active: true,
      is_primary_company: false,
      is_primary_legal_entity: true,
      is_primary_location: false,
      sort_order: 20,
    },
  );
}

async function seedContractTypes() {
  const types = [
    { code: "FT", name: "Vollzeit unbefristet", category: "STANDARD", pay_type: "SALARY", default_weekly_hours: 40, vacation_entitlement_days: 30 },
    { code: "PT", name: "Teilzeit", category: "STANDARD", pay_type: "SALARY", default_weekly_hours: 20, vacation_entitlement_days: 30 },
    { code: "HOURLY", name: "Stundenlohn Bau", category: "STANDARD", pay_type: "HOURLY", default_weekly_hours: 40, vacation_entitlement_days: 28 },
    { code: "TRAINEE", name: "Auszubildende/r", category: "TRAINEE", pay_type: "SALARY", default_weekly_hours: 39, vacation_entitlement_days: 30, requires_training_plan: true, requires_supervisor: true },
    { code: "STUDENT", name: "Werkstudent/in", category: "STUDENT", pay_type: "HOURLY", default_weekly_hours: 20, requires_student_status: true },
  ];
  for (const t of types) {
    await ensureRowFresh("public", "hr_core_contract_types", { tenant_id: TENANT_ID, code: t.code }, { ...t, is_active: true });
  }
}

async function seedLeave(ctx) {
  const vacation = await ensureRowFresh(
    "public",
    "hr_core_leave_types",
    { tenant_id: TENANT_ID, code: "VAC" },
    { name: "Erholungsurlaub", color: "#2563eb", is_paid: true, requires_approval: true, max_days_per_year: 30, category: "PAID", is_active: true },
  );
  const sick = await ensureRowFresh(
    "public",
    "hr_core_leave_types",
    { tenant_id: TENANT_ID, code: "SICK" },
    { name: "Krankheit", color: "#dc2626", is_paid: true, requires_approval: false, category: "PAID", is_active: true },
  );
  const unpaid = await ensureRowFresh(
    "public",
    "hr_core_leave_types",
    { tenant_id: TENANT_ID, code: "UNPAID" },
    { name: "Unbezahlt", color: "#6b7280", is_paid: false, requires_approval: true, category: "UNPAID", is_active: true },
  );
  const year = NOW.getFullYear();
  for (const emp of ctx.coded) {
    await ensureRowFresh(
      "public",
      "hr_core_leave_balances",
      { tenant_id: TENANT_ID, employee_id: emp.id, leave_type_id: vacation, year },
      { entitlement: 30, used: emp.code === "MA-1007" ? 8 : emp.code === "MA-1003" ? 5 : 2, carried_over: 3, adjustment: 0 },
    );
    await ensureRowFresh(
      "public",
      "hr_core_leave_balances",
      { tenant_id: TENANT_ID, employee_id: emp.id, leave_type_id: sick, year },
      { entitlement: 0, used: emp.code === "MA-1008" ? 3 : 0, carried_over: 0, adjustment: 0 },
    );
  }
  const samples = [
    { code: "MA-1003", type: vacation, start: addDays(-20), end: addDays(-16), days: 5, status: "APPROVED", reason: "Familienurlaub" },
    { code: "MA-1007", type: vacation, start: addDays(10), end: addDays(21), days: 10, status: "PENDING", reason: "Sommerurlaub Baupause" },
    { code: "MA-1008", type: sick, start: addDays(-4), end: addDays(-2), days: 3, status: "APPROVED", reason: "AU Grippe" },
    { code: "MA-1004", type: vacation, start: addDays(35), end: addDays(39), days: 5, status: "APPROVED", reason: "Brückentage" },
    { code: "MA-1011", type: unpaid, start: addDays(50), end: addDays(52), days: 3, status: "PENDING", reason: "Umzug" },
    { code: "MA-1006", type: vacation, start: addDays(-2), end: addDays(3), days: 4, status: "APPROVED", reason: "Aktuell im Urlaub" },
  ];
  for (const s of samples) {
    const emp = ctx.coded.find((e) => e.code === s.code);
    if (!emp) continue;
    await ensureRowFresh(
      "public",
      "hr_core_leave_requests",
      { tenant_id: TENANT_ID, employee_id: emp.id, start_date: isoDate(s.start) },
      {
        leave_type_id: s.type,
        end_date: isoDate(s.end),
        days_count: s.days,
        status: s.status,
        reason: s.reason,
        decided_at: s.status === "APPROVED" ? addDays(-1).toISOString() : null,
        decided_by: s.status === "APPROVED" ? ctx.actorId : null,
      },
    );
  }
}

async function seedAssets(ctx) {
  const laptop = await ensureRowFresh("public", "hr_core_asset_categories", { tenant_id: TENANT_ID, code: "IT-NB" }, { name: "Notebooks", requires_serial_number: true, is_active: true });
  const phone = await ensureRowFresh("public", "hr_core_asset_categories", { tenant_id: TENANT_ID, code: "IT-PH" }, { name: "Diensthandy", requires_serial_number: true, is_active: true });
  const tool = await ensureRowFresh("public", "hr_core_asset_categories", { tenant_id: TENANT_ID, code: "TOOL" }, { name: "Werkzeug / Gerät", requires_serial_number: true, is_active: true });
  const vehicle = await ensureRowFresh("public", "hr_core_asset_categories", { tenant_id: TENANT_ID, code: "FLEET" }, { name: "Fuhrpark", requires_serial_number: true, is_active: true });

  const assets = [
    { num: "IT-1001", name: "MacBook Pro 14\"", cat: laptop, emp: "MA-1001", manufacturer: "Apple", model: "MacBook Pro", serial: "C02DEMO1001", price: 2499 },
    { num: "IT-1002", name: "ThinkPad T14", cat: laptop, emp: "MA-1002", manufacturer: "Lenovo", model: "T14 Gen 5", serial: "LNVDEMO1002", price: 1680 },
    { num: "IT-1003", name: "ThinkPad T14", cat: laptop, emp: "MA-1003", manufacturer: "Lenovo", model: "T14 Gen 5", serial: "LNVDEMO1003", price: 1680 },
    { num: "PH-2001", name: "iPhone 15", cat: phone, emp: "MA-1002", manufacturer: "Apple", model: "iPhone 15", serial: "IP15DEMO01", price: 999 },
    { num: "PH-2002", name: "iPhone 15", cat: phone, emp: "MA-1004", manufacturer: "Apple", model: "iPhone 15", serial: "IP15DEMO02", price: 999 },
    { num: "WZ-3101", name: "Laser-Nivellier", cat: tool, emp: "MA-1005", manufacturer: "Leica", model: "Rugby 640", serial: "LEI-640-11", price: 1850 },
    { num: "WZ-3102", name: "Bolzenschneider", cat: tool, emp: null, manufacturer: "Knipex", model: "7102", serial: "KPX-7102-08", price: 220 },
    { num: "FZ-4001", name: "Transporter T6.1", cat: vehicle, emp: "MA-1011", manufacturer: "VW", model: "T6.1", serial: "WVWZZZ7HZDEMO01", price: 42000 },
    { num: "FZ-4002", name: "Pickup Amarok", cat: vehicle, emp: "MA-1010", manufacturer: "VW", model: "Amarok", serial: "WVWZZZ2HZDEMO02", price: 51000 },
    { num: "IT-1099", name: "Ersatz-Notebook", cat: laptop, emp: null, manufacturer: "Dell", model: "Latitude 5550", serial: "DLL-POOL-01", price: 1299 },
  ];
  for (const a of assets) {
    const assetId = await ensureRowFresh(
      "public",
      "hr_core_assets",
      { tenant_id: TENANT_ID, asset_number: a.num },
      {
        asset_category_id: a.cat,
        name: a.name,
        manufacturer: a.manufacturer,
        model: a.model,
        serial_number: a.serial,
        purchase_date: isoDate(addDays(-200)),
        purchase_price: a.price,
        warranty_until: isoDate(addDays(400)),
        status: a.emp ? "ASSIGNED" : "AVAILABLE",
      },
    );
    if (!a.emp) continue;
    const emp = ctx.coded.find((e) => e.code === a.emp);
    if (!emp) continue;
    await ensureRow("public", "hr_core_asset_assignments", { tenant_id: TENANT_ID, asset_id: assetId, employee_id: emp.id }, {
      assigned_at: addDays(-90).toISOString(),
      assigned_by: ctx.actorId,
      condition_at_assignment: "gut",
    });
  }
}

async function seedHrExtras(ctx) {
  const docs = [
    { code: "MA-1002", category: "CONTRACT", title: "Geschäftsführervertrag", issuer: "DEMOCompany", issued: addDays(-900), expires: null },
    { code: "MA-1003", category: "ID", title: "Personalausweis-Kopie", issuer: "Stadt Hamburg", issued: addDays(-400), expires: addDays(900) },
    { code: "MA-1005", category: "CERTIFICATE", title: "Schweißerschein MAG", issuer: "TÜV Nord", issued: addDays(-200), expires: addDays(160) },
    { code: "MA-1010", category: "CERTIFICATE", title: "Sachkunde Kran", issuer: "BG BAU", issued: addDays(-500), expires: addDays(40) },
    { code: "MA-1012", category: "CERTIFICATE", title: "Fahrerlaubnis Klasse C", issuer: "Führerscheinstelle", issued: addDays(-1200), expires: addDays(700) },
    { code: "MA-1007", category: "VISA", title: "Aufenthaltstitel", issuer: "ABH Hamburg", issued: addDays(-200), expires: addDays(80) },
  ];
  for (const d of docs) {
    const emp = ctx.coded.find((e) => e.code === d.code);
    if (!emp) continue;
    await ensureRowFresh(
      "public",
      "hr_core_employee_documents",
      { tenant_id: TENANT_ID, employee_id: emp.id, title: d.title },
      { category: d.category, issuer: d.issuer, issued_at: isoDate(d.issued), expires_at: d.expires ? isoDate(d.expires) : null, note: "Vorführdokument" },
    );
  }

  const allowances = [
    { code: "MA-1003", type: "TRANSPORT", name: "Firmenwagen-Pauschale", amount: 350 },
    { code: "MA-1005", type: "SHIFT", name: "Baustellenzulage", amount: 180 },
    { code: "MA-1010", type: "PHONE", name: "Handy-Pauschale", amount: 30 },
    { code: "MA-1001", type: "HOME_OFFICE", name: "Homeoffice", amount: 50 },
  ];
  for (const a of allowances) {
    const emp = ctx.coded.find((e) => e.code === a.code);
    if (!emp) continue;
    const type = a.type === "HOME_OFFICE" ? "INTERNET" : a.type;
    await ensureRowFresh(
      "public",
      "hr_core_employee_allowances",
      { tenant_id: TENANT_ID, employee_id: emp.id, name: a.name },
      { type, amount: a.amount, is_taxable: true, is_sv_relevant: true, valid_from: isoDate(addDays(-200)), notes: "Monatlich" },
    );
  }

  const sizes = [
    { code: "MA-1005", shirt_size: "L", pants_size: "52", shoe_size: "44", jacket_size: "L", safety_shoe_type: "S3", hi_vis_class: "2" },
    { code: "MA-1007", shirt_size: "M", pants_size: "50", shoe_size: "43", jacket_size: "M", safety_shoe_type: "S3", hi_vis_class: "2" },
    { code: "MA-1010", shirt_size: "XL", pants_size: "54", shoe_size: "46", jacket_size: "XL", safety_shoe_type: "S3", hi_vis_class: "3" },
    { code: "MA-1012", shirt_size: "L", pants_size: "52", shoe_size: "45", jacket_size: "L", safety_shoe_type: "S1", hi_vis_class: "2" },
    { code: "MA-1004", shirt_size: "S", pants_size: "38", shoe_size: "39", jacket_size: "S", safety_shoe_type: "S3", hi_vis_class: "2" },
  ];
  for (const s of sizes) {
    const emp = ctx.coded.find((e) => e.code === s.code);
    if (!emp) continue;
    await ensureRowFresh("public", "hr_core_employee_clothing_sizes", { tenant_id: TENANT_ID, employee_id: emp.id }, s);
  }

  for (const emp of ctx.coded.slice(0, 8)) {
    await ensureRowFresh(
      "public",
      "hr_core_employee_work_schedules",
      { tenant_id: TENANT_ID, employee_id: emp.id, valid_from: "2026-01-01" },
      {
        weekly_target_hours: 40,
        work_days_per_week: 5,
        schedule_type: "FIXED",
        monday_hours: 8,
        tuesday_hours: 8,
        wednesday_hours: 8,
        thursday_hours: 8,
        friday_hours: 8,
        saturday_hours: 0,
        sunday_hours: 0,
      },
    );
  }
}

async function seedWorkSessions(ctx) {
  const punchCodes = ["MA-1005", "MA-1007", "MA-1010", "MA-1012"];
  for (const code of punchCodes) {
    const emp = ctx.coded.find((e) => e.code === code);
    if (!emp) continue;
    for (let i = 1; i <= 8; i++) {
      const day = workdaysBack(i);
      const start = new Date(day);
      start.setHours(6 + (i % 2), 15, 0, 0);
      const end = new Date(start);
      end.setHours(15, 45, 0, 0);
      await ensureRow(
        "public",
        "hr_core_work_sessions",
        { tenant_id: TENANT_ID, employee_id: emp.id, work_date: isoDate(day) },
        {
          started_at: start.toISOString(),
          ended_at: end.toISOString(),
          break_minutes: 30,
          status: "CLOSED",
          note: "Baustelle",
        },
      );
    }
  }
  const openEmp = ctx.coded.find((e) => e.code === "MA-1005");
  if (openEmp) {
    const today = isoDate(NOW);
    // Pro Person darf nur eine Stempelung offen sein: ältere offene (z. B. nach dem Verschieben
    // durch refresh-demo-tenant.mjs) mit einem normalen Arbeitstag abschließen.
    await client.query(
      `update public.hr_core_work_sessions
          set ended_at = started_at + interval '8 hours 30 minutes', break_minutes = 30, status = 'CLOSED'
        where tenant_id = $1 and employee_id = $2 and ended_at is null and work_date <> $3`,
      [TENANT_ID, openEmp.id, today],
    );
    await ensureRow(
      "public",
      "hr_core_work_sessions",
      { tenant_id: TENANT_ID, employee_id: openEmp.id, work_date: today },
      {
        started_at: new Date(new Date(NOW).setHours(6, 42, 0, 0)).toISOString(),
        ended_at: null,
        break_minutes: 0,
        status: "OPEN",
        note: "Laufende Stempelung für die Vorführung",
      },
    );
  }
}

async function seedRecruiting(ctx) {
  const pipeline = await ensureRowFresh(
    "public",
    "hr_plus_recruiting_pipelines",
    { tenant_id: TENANT_ID, name: "Bau / Standard" },
    {
      description: "Standardpipeline für gewerbliche und kaufmännische Stellen",
      is_default: true,
      is_active: true,
      stages: JSON.stringify(["Bewerbung eingegangen", "Screening", "Fachinterview", "Angebot", "Eingestellt", "Abgelehnt"]),
    },
  );
  const deptBau = ctx.departments.find((d) => /Hochbau|Bauleitung/i.test(d.name));
  const loc = ctx.locations[0];
  const candidates = [
    { first: "Lena", last: "Hartmann", email: "lena.hartmann@bewerber.example", position: "Bauleiterin Hochbau", stage: "Fachinterview", source: "Indeed", rating: 5, min: 5200, max: 5800 },
    { first: "Omar", last: "Said", email: "omar.said@bewerber.example", position: "Maurer", stage: "Screening", source: "Empfehlung", rating: 4, min: 3200, max: 3600 },
    { first: "Sofia", last: "Meier", email: "sofia.meier@bewerber.example", position: "Buchhalterin", stage: "Angebot", source: "LinkedIn", rating: 5, min: 4200, max: 4600 },
    { first: "Jan", last: "Kruse", email: "jan.kruse@bewerber.example", position: "Tiefbaufacharbeiter", stage: "Bewerbung eingegangen", source: "Agentur", rating: 3, min: 3000, max: 3400 },
    { first: "Aisha", last: "Nurbekova", email: "aisha.n@bewerber.example", position: "Disponentin", stage: "Screening", source: "Karriereseite", rating: 4, min: 3800, max: 4100 },
    { first: "Piotr", last: "Kowalski", email: "piotr.k@bewerber.example", position: "Polier", stage: "Abgelehnt", source: "Indeed", rating: 2, min: 4500, max: 5000 },
    { first: "Mira", last: "Jensen", email: "mira.jensen@bewerber.example", position: "Bauleiter Tiefbau", stage: "Eingestellt", source: "Empfehlung", rating: 5, min: 5400, max: 6000 },
    { first: "Tim", last: "Berger", email: "tim.berger@bewerber.example", position: "Kranführer", stage: "Fachinterview", source: "Messe", rating: 4, min: 3600, max: 4000 },
  ];
  for (const c of candidates) {
    const id = await ensureRowFresh(
      "public",
      "hr_plus_candidates",
      { tenant_id: TENANT_ID, email: c.email },
      {
        first_name: c.first,
        last_name: c.last,
        phone: "+49 170 5550100",
        position_applied: c.position,
        department_id: deptBau?.id ?? null,
        location_id: loc?.id ?? null,
        source: c.source,
        pipeline_id: pipeline,
        current_stage: c.stage,
        status: c.stage === "Abgelehnt" ? "REJECTED" : c.stage === "Eingestellt" ? "HIRED" : "ACTIVE",
        notes: `Demo-Kandidat für ${c.position}`,
        salary_expectation_min: c.min,
        salary_expectation_max: c.max,
        salary_expectation_currency: "EUR",
        earliest_start_date: isoDate(addDays(21)),
        rating: c.rating,
        created_by: ctx.actorId,
      },
    );
    await ensureRow(
      "public",
      "hr_plus_candidate_activities",
      { tenant_id: TENANT_ID, candidate_id: id, title: "Bewerbung eingegangen" },
      { activity_type: "STAGE_CHANGE", to_stage: "Bewerbung eingegangen", description: "Online-Bewerbung erfasst." },
    );
    if (c.stage !== "Bewerbung eingegangen") {
      await ensureRow(
        "public",
        "hr_plus_candidate_activities",
        { tenant_id: TENANT_ID, candidate_id: id, title: `Phase: ${c.stage}` },
        { activity_type: "STAGE_CHANGE", from_stage: "Bewerbung eingegangen", to_stage: c.stage },
      );
    }
    await ensureRow(
      "public",
      "hr_plus_candidate_activities",
      { tenant_id: TENANT_ID, candidate_id: id, title: "Telefonisches Vorgespräch" },
      {
        activity_type: "INTERVIEW",
        interview_type: "PHONE",
        interview_result: c.rating >= 4 ? "POSITIVE" : "NEUTRAL",
        interview_notes: "Vorführnotiz: Fachlich passend, zeitnah verfügbar.",
        scheduled_at: addDays(-3).toISOString(),
      },
    );
  }
}

async function seedQualifications(ctx) {
  const catalog = [
    { code: "SCC", name: "SCC Sicherheitsschein", category: "Sicherheit", months: 36, mandatory: true, safety: true },
    { code: "FIRSTAID", name: "Erste Hilfe", category: "Sicherheit", months: 24, mandatory: true, safety: true },
    { code: "WELD", name: "Schweißprüfung MAG", category: "Fach", months: 24, mandatory: false, safety: false },
    { code: "CRANE", name: "Kranführerschein", category: "Geräte", months: 60, mandatory: false, safety: true },
    { code: "FORK", name: "Flurförderzeuge", category: "Geräte", months: 36, mandatory: false, safety: true },
    { code: "A1", name: "A1-Bescheinigung", category: "Entsendung", months: 12, mandatory: false, safety: false },
    { code: "ENGLISH", name: "Englisch B2", category: "Sprache", months: null, mandatory: false, safety: false },
    { code: "PM", name: "Projektleitung Bau", category: "Führung", months: 60, mandatory: false, safety: false },
  ];
  const ids = {};
  for (const q of catalog) {
    ids[q.code] = await ensureRowFresh(
      "public",
      "hr_plus_qualification_catalog",
      { tenant_id: TENANT_ID, code: q.code },
      {
        name: q.name,
        category: q.category,
        validity_months: q.months,
        reminder_months: q.months ? 2 : null,
        is_mandatory: q.mandatory,
        is_active: true,
        training_provider: "BG BAU / intern",
        training_duration_hours: 8,
      },
    );
  }
  const grants = [
    { emp: "MA-1005", q: "SCC", acquired: -400, expires: 200, status: "VALID" },
    { emp: "MA-1005", q: "FIRSTAID", acquired: -700, expires: 20, status: "VALID" },
    { emp: "MA-1007", q: "SCC", acquired: -100, expires: 900, status: "VALID" },
    { emp: "MA-1010", q: "CRANE", acquired: -800, expires: 35, status: "VALID" },
    { emp: "MA-1012", q: "CRANE", acquired: -200, expires: 1400, status: "VALID" },
    { emp: "MA-1003", q: "PM", acquired: -600, expires: 800, status: "VALID" },
    { emp: "MA-1001", q: "ENGLISH", acquired: -1000, expires: null, status: "VALID" },
    { emp: "MA-1008", q: "WELD", acquired: -900, expires: -10, status: "EXPIRED" },
    { emp: "MA-1004", q: "A1", acquired: -50, expires: 250, status: "VALID" },
    { emp: "MA-1011", q: "FORK", acquired: -120, expires: 900, status: "VALID" },
  ];
  for (const g of grants) {
    const emp = ctx.coded.find((e) => e.code === g.emp);
    if (!emp || !ids[g.q]) continue;
    await ensureRowFresh(
      "public",
      "hr_plus_employee_qualifications",
      { tenant_id: TENANT_ID, employee_id: emp.id, qualification_id: ids[g.q] },
      {
        acquired_at: isoDate(addDays(g.acquired)),
        expires_at: g.expires != null ? isoDate(addDays(g.expires)) : null,
        status: g.status,
        certificate_number: `${g.q}-${g.emp}`,
        issuing_authority: "BG BAU",
        is_safety_relevant: ["SCC", "FIRSTAID", "CRANE", "FORK"].includes(g.q),
        next_due_date: g.expires != null ? isoDate(addDays(g.expires)) : null,
      },
    );
  }
  return ids;
}

async function seedTraining(ctx, qualIds) {
  const sessions = [
    { title: "Erste-Hilfe-Auffrischung", q: "FIRSTAID", date: addDays(14), status: "SCHEDULED", loc: "Zentrale Hamburg" },
    { title: "SCC Unterweisung Baustelle", q: "SCC", date: addDays(28), status: "SCHEDULED", loc: "Bauhof Norderstedt" },
    { title: "Kransicherheit Jahresunterweisung", q: "CRANE", date: addDays(-21), status: "COMPLETED", loc: "Bauhof Norderstedt" },
    { title: "Brandschutzhelfer", q: "FIRSTAID", date: addDays(45), status: "SCHEDULED", loc: "Online" },
    { title: "Schweißprüfung MAG Wiederholung", q: "WELD", date: addDays(7), status: "SCHEDULED", loc: "Schweißtechnik Nord" },
  ];
  for (const s of sessions) {
    const sid = await ensureRowFresh(
      "public",
      "hr_plus_training_sessions",
      { tenant_id: TENANT_ID, title: s.title },
      {
        qualification_id: qualIds[s.q] ?? null,
        description: "Pflichtunterweisung für die Vorführung",
        scheduled_date: isoDate(s.date),
        scheduled_time: "09:00:00",
        duration_hours: 8,
        location: s.loc,
        is_online: /online/i.test(s.loc),
        max_participants: 12,
        trainer_name: "Ingrid Vogt",
        trainer_external: true,
        cost_per_person: 180,
        total_cost: 1800,
        status: s.status,
        calendar_color: "#0c4a6e",
      },
    );
    const participants = ctx.coded.slice(0, s.status === "COMPLETED" ? 6 : 8);
    for (const emp of participants) {
      await ensureRow(
        "public",
        "hr_plus_training_participants",
        { tenant_id: TENANT_ID, session_id: sid, employee_id: emp.id },
        {
          status: s.status === "COMPLETED" ? "ATTENDED" : "REGISTERED",
          passed: s.status === "COMPLETED" ? true : null,
          certificate_issued: s.status === "COMPLETED",
        },
      );
    }
  }
}

async function seedOnboarding(ctx) {
  const tpl = await ensureRowFresh(
    "public",
    "hr_plus_checklist_templates",
    { tenant_id: TENANT_ID, name: "Onboarding gewerblich" },
    { description: "Standard-Checkliste Baustelle", checklist_type: "ONBOARDING", is_default: true, is_active: true },
  );
  const items = [
    { title: "Vertrag unterschrieben", category: "HR", offset: 0 },
    { title: "IT-Zugang / E-Mail", category: "IT", offset: 1 },
    { title: "PSA ausgegeben", category: "Safety", offset: 1 },
    { title: "Sicherheitsunterweisung", category: "Safety", offset: 2 },
    { title: "Baustellenausweis", category: "Ops", offset: 3 },
    { title: "Vorstellung Team", category: "HR", offset: 3 },
  ];
  const itemIds = [];
  for (let i = 0; i < items.length; i++) {
    itemIds.push(
      await ensureRowFresh(
        "public",
        "hr_plus_checklist_template_items",
        { tenant_id: TENANT_ID, template_id: tpl, title: items[i].title },
        { category: items[i].category, due_days_offset: items[i].offset, sort_order: i + 1, is_required: true, is_active: true },
      ),
    );
  }
  const offTpl = await ensureRowFresh(
    "public",
    "hr_plus_checklist_templates",
    { tenant_id: TENANT_ID, name: "Offboarding Standard" },
    { checklist_type: "OFFBOARDING", is_default: true, is_active: true },
  );
  await ensureRowFresh(
    "public",
    "hr_plus_checklist_template_items",
    { tenant_id: TENANT_ID, template_id: offTpl, title: "Arbeitsmittel zurück" },
    { category: "IT", sort_order: 1, is_required: true, is_active: true },
  );

  const target = ctx.coded.find((e) => e.code === "MA-1012") || ctx.coded[ctx.coded.length - 1];
  if (!target) return;
  const cl = await ensureRowFresh(
    "public",
    "hr_plus_employee_checklists",
    { tenant_id: TENANT_ID, employee_id: target.id, name: "Onboarding Frank Zimmermann" },
    {
      template_id: tpl,
      checklist_type: "ONBOARDING",
      reference_date: isoDate(addDays(-10)),
      status: "IN_PROGRESS",
      created_by: ctx.actorId,
    },
  );
  for (let i = 0; i < items.length; i++) {
    const done = i < 3;
    await ensureRowFresh(
      "public",
      "hr_plus_employee_checklist_items",
      { tenant_id: TENANT_ID, checklist_id: cl, title: items[i].title },
      {
        template_item_id: itemIds[i],
        category: items[i].category,
        due_date: isoDate(addDays(items[i].offset)),
        is_completed: done,
        completed_at: done ? addDays(-5).toISOString() : null,
        completed_by: done ? ctx.actorId : null,
        sort_order: i + 1,
        is_required: true,
      },
    );
  }
}

async function seedClothing(ctx) {
  const stock = [
    { code: "PSA-JACK-L", name: "Warnschutzjacke", type: "PPE", size: "L", color: "gelb", qty: 18 },
    { code: "PSA-JACK-XL", name: "Warnschutzjacke", type: "PPE", size: "XL", color: "gelb", qty: 12 },
    { code: "PSA-SHOE-44", name: "Sicherheitsschuh S3", type: "PPE", size: "44", color: "schwarz", qty: 7 },
    { code: "PSA-HELM", name: "Schutzhelm", type: "PPE", size: "UNI", color: "weiß", qty: 25 },
    { code: "WORK-TSHIRT-L", name: "Arbeitsshirt", type: "CLOTHING", size: "L", color: "navy", qty: 30 },
    { code: "WORK-PANT-52", name: "Arbeitshose", type: "CLOTHING", size: "52", color: "navy", qty: 14 },
  ];
  const ids = {};
  for (const s of stock) {
    ids[s.code] = await ensureRowFresh(
      "public",
      "hr_plus_clothing_inventory",
      { tenant_id: TENANT_ID, article_code: s.code },
      {
        article_name: s.name,
        article_type: s.type,
        size: s.size,
        color: s.color,
        stock_quantity: s.qty,
        min_stock_level: 5,
        unit_price: s.type === "PPE" ? 48 : 22,
        is_active: true,
      },
    );
  }
  const issues = [
    { emp: "MA-1005", article: "PSA-JACK-L", qty: 1 },
    { emp: "MA-1007", article: "PSA-HELM", qty: 1 },
    { emp: "MA-1010", article: "PSA-SHOE-44", qty: 1 },
    { emp: "MA-1012", article: "WORK-TSHIRT-L", qty: 2 },
  ];
  for (const i of issues) {
    const emp = ctx.coded.find((e) => e.code === i.emp);
    if (!emp || !ids[i.article]) continue;
    await ensureRow(
      "public",
      "hr_plus_clothing_issues",
      { tenant_id: TENANT_ID, employee_id: emp.id, inventory_item_id: ids[i.article] },
      { quantity: i.qty, issued_at: isoDate(addDays(-40)), issued_by: ctx.actorId, notes: "Ausgabe Bauhof" },
    );
  }
}

async function seedCapabilities(ctx) {
  const caps = [
    { code: "HR_VIEW", name: "Personalakten lesen", module: "hr" },
    { code: "HR_PAY", name: "Entgelt einsehen", module: "hr", sensitive: true },
    { code: "FIN_PAY", name: "Zahlungsläufe freigeben", module: "finance", sensitive: true },
    { code: "PRJ_LEAD", name: "Projektleitung", module: "projects" },
    { code: "SITE_LOG", name: "Bautagebuch führen", module: "projects" },
  ];
  const ids = {};
  for (const c of caps) {
    ids[c.code] = await ensureRowFresh(
      "public",
      "hr_plus_capability_definitions",
      { tenant_id: TENANT_ID, code: c.code },
      { name: c.name, module: c.module, is_sensitive: Boolean(c.sensitive), is_active: true, description: "Demo-Berechtigung" },
    );
  }
  const map = [
    { emp: "MA-1001", cap: "HR_VIEW" },
    { emp: "MA-1001", cap: "HR_PAY" },
    { emp: "MA-1002", cap: "FIN_PAY" },
    { emp: "MA-1003", cap: "PRJ_LEAD" },
    { emp: "MA-1004", cap: "PRJ_LEAD" },
    { emp: "MA-1005", cap: "SITE_LOG" },
  ];
  for (const m of map) {
    const emp = ctx.coded.find((e) => e.code === m.emp);
    if (!emp || !ids[m.cap]) continue;
    await ensureRow(
      "public",
      "hr_plus_capability_grants",
      { tenant_id: TENANT_ID, employee_id: emp.id, capability_id: ids[m.cap] },
      { status: "ACTIVE", granted_by: ctx.actorId, notes: "Vorführung" },
    );
  }
}

async function seedTariffs(ctx) {
  const agr = await ensureRowFresh(
    "public",
    "hr_plus_collective_agreements",
    { tenant_id: TENANT_ID, code: "BRTV-BAU" },
    { name: "Bundesrahmentarifvertrag Bau", description: "Demo-Tarif für gewerbliche Mitarbeiter", is_active: true },
  );
  const e1 = await ensureRowFresh(
    "public",
    "hr_plus_pay_grade_definitions",
    { tenant_id: TENANT_ID, code: "E1" },
    { collective_agreement_id: agr, name: "Helfer", level: 1, description: "Ungelernt" },
  );
  const e3 = await ensureRowFresh(
    "public",
    "hr_plus_pay_grade_definitions",
    { tenant_id: TENANT_ID, code: "E3" },
    { collective_agreement_id: agr, name: "Geselle", level: 3, description: "Facharbeiter" },
  );
  const e5 = await ensureRowFresh(
    "public",
    "hr_plus_pay_grade_definitions",
    { tenant_id: TENANT_ID, code: "E5" },
    { collective_agreement_id: agr, name: "Polier", level: 5, min_qualification: "Meister" },
  );
  const ver = await ensureRowFresh(
    "public",
    "hr_plus_pay_grade_versions",
    { tenant_id: TENANT_ID, version_name: "2026-01" },
    {
      collective_agreement_id: agr,
      effective_from: "2026-01-01",
      notes: "Jahresanpassung",
      is_draft: false,
      created_by: ctx.actorId,
      approved_at: addDays(-200).toISOString(),
      approved_by: ctx.actorId,
    },
  );
  const values = [
    { def: e1, monthly: 2800, hourly: 16.15 },
    { def: e3, monthly: 3450, hourly: 19.9 },
    { def: e5, monthly: 4200, hourly: 24.2 },
  ];
  for (const v of values) {
    await ensureRowFresh(
      "public",
      "hr_plus_pay_grade_values",
      { tenant_id: TENANT_ID, pay_grade_version_id: ver, pay_grade_definition_id: v.def },
      {
        base_salary_monthly: v.monthly,
        base_salary_hourly: v.hourly,
        overtime_surcharge_percent: 25,
        night_surcharge_percent: 20,
        sunday_surcharge_percent: 50,
        holiday_surcharge_percent: 100,
        vacation_days_base: 30,
        weekly_hours: 40,
      },
    );
  }
}

async function seedFinanceDocs(ctx) {
  for (let i = 0; i < ctx.orders.length; i++) {
    const orderId = ctx.orders[i].id;
    await ensureRow(
      "finance",
      "order_items",
      { tenant_id: TENANT_ID, order_id: orderId, position: 1 },
      { title: "Baumeisterleistungen", description: "Leistungsposition 1", quantity: 1, unit: "pauschal", unit_price_minor: 8500000, total_net_minor: 8500000 },
    );
    await ensureRow(
      "finance",
      "order_items",
      { tenant_id: TENANT_ID, order_id: orderId, position: 2 },
      { title: "Nachtrag Material", quantity: 12, unit: "t", unit_price_minor: 18500, total_net_minor: 222000 },
    );
  }
  for (let i = 0; i < ctx.deliveryNotes.length; i++) {
    await ensureRow(
      "finance",
      "delivery_note_lines",
      { tenant_id: TENANT_ID, delivery_note_id: ctx.deliveryNotes[i].id, position: 1 },
      {
        title: "Lieferung Betonfertigteile",
        quantity: 8,
        unit: "Stk",
        warehouse_id: ctx.warehouses[0]?.id ?? null,
      },
    );
  }
  for (let i = 0; i < Math.min(ctx.customers.length, 6); i++) {
    const inv = ctx.financeInvoices[i] ?? null;
    await ensureRowFresh(
      "finance",
      "credit_notes",
      { tenant_id: TENANT_ID, credit_note_number: `GS-2026-${String(i + 1).padStart(3, "0")}` },
      {
        status: i % 3 === 0 ? "draft" : "finalized",
        customer_id: ctx.customers[i].id,
        invoice_id: inv?.id ?? null,
        currency_code: "EUR",
        total_net_minor: 125000 + i * 15000,
        total_gross_minor: 148750 + i * 17850,
        issue_date: isoDate(addDays(-12 + i)),
        reason: "Mängelabzug / Skonto-Korrektur",
        legal_entity_id: ctx.legalEntityId,
        created_by: ctx.actorId,
      },
    );
  }

  await ensureExists("core", "countries", { code: "KZ" }, { name: "Kazakhstan" });
  const tax = await ensureRowFresh(
    "finance_plus",
    "tax_profiles",
    { tenant_id: TENANT_ID, name: "Kazakhstan / EU mix" },
    { country_code: "KZ", is_default: true },
  );
  await ensureRowFresh("finance_plus", "tax_rates", { tenant_id: TENANT_ID, tax_profile_id: tax, code: "KZ-12" }, { label: "KZT MwSt 12%", rate_bp: 1200, is_active: true });
  await ensureRowFresh("finance_plus", "tax_rates", { tenant_id: TENANT_ID, tax_profile_id: tax, code: "EU-19" }, { label: "DE USt 19%", rate_bp: 1900, is_active: true });
  await ensureRowFresh("finance_plus", "tax_rates", { tenant_id: TENANT_ID, tax_profile_id: tax, code: "EU-0" }, { label: "steuerfrei innerg.", rate_bp: 0, is_active: true });

  await ensureRowFresh(
    "finance_plus",
    "email_templates",
    { tenant_id: TENANT_ID, type: "invoice", language_code: "en-US" },
    {
      subject_template: "Invoice {{invoice_number}} from DEMOCompany",
      body_template_html: "<p>Dear {{customer_name}},</p><p>please find invoice {{invoice_number}} attached.</p>",
      body_template_text: "Invoice {{invoice_number}} attached.",
      is_default: true,
    },
  );
  await ensureRowFresh(
    "finance_plus",
    "email_templates",
    { tenant_id: TENANT_ID, type: "offer", language_code: "en-US" },
    {
      subject_template: "Offer {{offer_number}} from DEMOCompany",
      body_template_html: "<p>Please find our offer {{offer_number}} attached.</p>",
      is_default: true,
    },
  );
}

async function seedVendorPaymentRuns(ctx) {
  const { rows: banks } = await client.query(
    `select id from public.company_bank_accounts where tenant_id = $1 order by sort_order limit 1`,
    [TENANT_ID],
  );
  const bankId = banks[0]?.id;
  if (!bankId || ctx.apOpen.length === 0) return;
  const runId = await ensureRowFresh(
    "public",
    "vendor_payment_runs",
    { tenant_id: TENANT_ID, run_number: "ZLL-2026-001" },
    {
      status: "draft",
      bank_account_id: bankId,
      execution_purpose: "vendor_payments",
      currency_code: "EUR",
      created_by: ctx.actorId,
      notes: "Wöchentlicher Lieferantenlauf (Demo)",
      execution_status: "not_submitted",
      approval_status: "not_required",
      bank_submission_status: "not_submitted",
      execution_date: isoDate(addDays(2)),
    },
  );
  for (let i = 0; i < ctx.apOpen.length; i++) {
    const ap = ctx.apOpen[i];
    if (!ap.vendor_id) continue;
    await ensureRow(
      "public",
      "vendor_payment_run_items",
      { tenant_id: TENANT_ID, run_id: runId, source_id: ap.id },
      {
        source_type: "manual",
        payee_vendor_id: ap.vendor_id,
        amount_gross: Number(ap.total_minor) / 100,
        currency_code: ap.currency_code || "EUR",
        payment_reference: `AP-${i + 1}`,
        remittance_text: "Demo payment run",
        item_status: "included",
        execution_status: "pending",
      },
    );
  }
}

async function seedNotes(ctx) {
  const companyRoot = await ensureRowFresh(
    "notes",
    "folders",
    { tenant_id: TENANT_ID, name: "Company", scope: "company" },
    { parent_id: null, owner_id: null, created_by: ctx.actorId, sort_order: 10 },
  );
  const projectsFolder = await ensureRowFresh(
    "notes",
    "folders",
    { tenant_id: TENANT_ID, name: "Projects", scope: "company" },
    { parent_id: companyRoot, owner_id: null, created_by: ctx.actorId, ancestor_ids: [companyRoot], sort_order: 20 },
  );
  const personal = await ensureRowFresh(
    "notes",
    "folders",
    { tenant_id: TENANT_ID, name: "Personal", scope: "personal", owner_id: ctx.actorId },
    { parent_id: null, created_by: ctx.actorId, sort_order: 10 },
  );
  await ensureRowFresh("notes", "tags", { tenant_id: TENANT_ID, name: "Kickoff" }, { color: "blue", sort_order: 10 });
  await ensureRowFresh("notes", "tags", { tenant_id: TENANT_ID, name: "Risk" }, { color: "red", sort_order: 20 });
  await ensureRowFresh("notes", "tags", { tenant_id: TENANT_ID, name: "HR" }, { color: "green", sort_order: 30 });

  const notes = [
    { folder: companyRoot, title: "Q3 steering notes", html: "<p>Cash collection focus on Klinikum and Hafenareal. Payroll freeze Friday.</p>", tags: ["Kickoff"] },
    { folder: projectsFolder, title: "BV-2025-014 Wohnquartier risks", html: "<p>Groundwater higher than expected. Extra pumping to be quoted.</p>", tags: ["Risk"] },
    { folder: projectsFolder, title: "Handover checklist library", html: "<p>Standard handover for roof, facade, MEP. Attach photos in site log.</p>", tags: ["Kickoff"] },
    { folder: personal, title: "Agenda Friday GF", html: "<p>1) Open items 2) Recruiting Bauleiterin 3) Crane cert expiry</p>", tags: ["HR"] },
    { folder: companyRoot, title: "Safety stand-down 12 Aug", html: "<p>Near miss with excavator swing radius. Toolbox talk completed.</p>", tags: ["Risk"] },
    { folder: companyRoot, title: "Customer visit Stadtwerke", html: "<p>Positive feedback on Norderstedt hall. Follow-up offer for PV canopy.</p>", tags: ["Kickoff"] },
    { folder: personal, title: "Travel Almaty / Hamburg", html: "<p>Mixed currency demo: invoices in EUR, payroll discussion in KZT.</p>", tags: [] },
    { folder: projectsFolder, title: "Fernwärme Mitte – night shifts", html: "<p>City permit for two night closures in October.</p>", tags: ["Risk"] },
  ];
  for (const n of notes) {
    const noteId = await ensureRowFresh(
      "notes",
      "notes",
      { tenant_id: TENANT_ID, title: n.title, owner_id: ctx.actorId },
      {
        folder_id: n.folder,
        content_html: n.html,
        content_text: n.html.replace(/<[^>]+>/g, ""),
        tags: n.tags,
        created_by: ctx.actorId,
        editor_kind: "tiptap",
      },
    );
    await ensureExists("notes", "favorites", { tenant_id: TENANT_ID, note_id: noteId, user_id: ctx.actorId });
  }
}

async function seedDocuments(ctx) {
  const docs = [
    { title: "Framework agreement Stadtwerke", entity: "customer", status: "approved" },
    { title: "HSE plan Wohnquartier Lübeck", entity: "project", status: "draft" },
    { title: "Subcontractor QA protocol", entity: "vendor", status: "validated" },
    { title: "Letter of intent Klinikum", entity: "customer", status: "draft" },
    { title: "Insurance certificate 2026", entity: "none", status: "approved" },
    { title: "A1 posting pack Poland crew", entity: "project", status: "draft" },
  ];
  for (const d of docs) {
    let entityId = null;
    if (d.entity === "customer") entityId = ctx.customers[0]?.id ?? null;
    if (d.entity === "vendor") entityId = ctx.vendors[0]?.id ?? null;
    if (d.entity === "project") entityId = ctx.projects[0]?.id ?? null;
    await ensureRowFresh(
      "core",
      "documents",
      { tenant_id: TENANT_ID, title: d.title },
      {
        status: d.status === "approved" ? "validated" : d.status,
        primary_entity_type: d.entity,
        primary_entity_id: entityId,
        confidentiality: "internal",
        created_by: ctx.actorId,
        validated_by: d.status === "validated" || d.status === "approved" ? ctx.actorId : null,
        validated_at: d.status === "validated" || d.status === "approved" ? addDays(-4).toISOString() : null,
      },
    );
  }
  for (const p of ctx.projects.slice(0, 6)) {
    await ensureRowFresh(
      "public",
      "project_documents",
      { tenant_id: TENANT_ID, project_id: p.id, title: `Baustellenordnung ${p.code}` },
      {
        description: "Site rules for visitors and subcontractors",
        category: "hse",
        source: "upload",
        status: "active",
        mime_type: "application/pdf",
        tags: ["hse", "demo"],
        created_by: ctx.actorId,
      },
    );
  }
  for (const p of ctx.projects.slice(0, 4)) {
    await ensureExists("public", "project_favorites", { tenant_id: TENANT_ID, project_id: p.id, user_id: ctx.actorId });
  }
}

async function seedTasks(ctx) {
  const extra = [
    { title: "Freigabe Nachtrag Klinikum", status: "in_progress", priority: "high", due: 3, project: 3 },
    { title: "Kranführer-Nachweis erneuern", status: "open", priority: "high", due: 5, project: 0 },
    { title: "Angebot PV-Überdachung Stadtwerke", status: "waiting", priority: "normal", due: 12, project: 0 },
    { title: "Inventur Bauhof vorbereiten", status: "open", priority: "normal", due: 8, project: null },
    { title: "Onboarding Frank abschließen", status: "in_progress", priority: "normal", due: 4, project: null },
    { title: "Mahnung WBG prüfen", status: "question", priority: "high", due: 1, project: null },
    { title: "Bautagebuch KW36 unterschreiben", status: "open", priority: "normal", due: 2, project: 7 },
    { title: "Q3 Forecast aktualisieren", status: "deferred", priority: "low", due: 20, project: null },
    { title: "Sicherheitsunterweisung dokumentieren", status: "done", priority: "normal", due: -3, project: 4 },
    { title: "Lieferantenlauf KW36", status: "open", priority: "high", due: 1, project: null },
  ];
  for (const t of extra) {
    const project = t.project != null ? ctx.projects[t.project] : null;
    await ensureRowFresh(
      "public",
      "tenant_tasks",
      { tenant_id: TENANT_ID, title: t.title },
      {
        description: "Demo-Aufgabe für die Vorführung",
        status: t.status,
        priority: t.priority,
        due_date: isoDate(addDays(t.due)),
        start_date: isoDate(addDays(Math.min(0, t.due - 5))),
        created_by: ctx.actorId,
        assignee_user_id: ctx.actorId,
        completed_at: t.status === "done" ? addDays(-1).toISOString() : null,
        linked_entity_type: project ? "project" : null,
        linked_entity_id: project?.id ?? null,
        linked_entity_label: project ? `${project.code} ${project.name}` : null,
      },
    );
  }
}

async function seedSupport(ctx) {
  const tickets = [
    { type: "question", module: "hr", subject: "How do we export DATEV for mixed EUR/KZT payroll?" },
    { type: "bug", module: "finance", subject: "Open items filter resets after language switch" },
    { type: "feature_request", module: "projects", subject: "Site log photo markup on iPhone" },
    { type: "problem", module: "email", subject: "Calendar invite not showing attendee status" },
    { type: "question", module: "inventory", subject: "Can we reserve stock against a delivery note?" },
  ];
  // inventory is not in i18n list — use other if needed
  tickets[4].module = "other";
  for (const t of tickets) {
    await ensureRowFresh(
      "public",
      "support_tickets",
      { tenant_id: TENANT_ID, subject: t.subject },
      {
        created_by: ctx.actorId,
        type: t.type,
        module: t.module,
        status: "open",
        sync_status: "pending",
        diagnostics_json: { demo: true },
      },
    );
  }
}

async function seedMailChrome(ctx) {
  for (const u of ctx.users) {
    await ensureRowFresh(
      "mail",
      "user_signatures",
      { tenant_id: TENANT_ID, user_id: u.id },
      {
        personal_block_html: `<p><strong>${u.display_name}</strong><br/>DEMOCompany<br/>Almaty · Hamburg</p>`,
        job_title: u.id === ctx.actorId ? "Managing director" : "Consultant",
        department: "Management",
        phone: "+7 727 000 00 00",
        mobile: "+7 701 000 00 00",
      },
    );
  }
  await ensureRowFresh(
    "mail",
    "email_templates",
    { tenant_id: TENANT_ID, name: "Offer follow-up" },
    {
      category: "sales",
      language_code: "en",
      subject_template: "Follow-up: {{offer_number}}",
      body_html_template: "<p>Hello {{contact_name}},</p><p>Did you have a chance to review our offer?</p>",
      is_shared: true,
      created_by: ctx.actorId,
    },
  );
  await ensureRowFresh(
    "mail",
    "email_templates",
    { tenant_id: TENANT_ID, name: "Site meeting invite" },
    {
      category: "projects",
      language_code: "en",
      subject_template: "Site meeting {{project_code}}",
      body_html_template: "<p>Please join the weekly site meeting.</p>",
      is_shared: true,
      created_by: ctx.actorId,
    },
  );
  await ensureRow(
    "mail",
    "email_rules",
    { tenant_id: TENANT_ID, rule_type: "domain_match" },
    {
      enabled: true,
      match_json: { domain: "stadtwerke.example" },
      action_json: { add_tag: "key-account" },
      priority: 10,
      created_by: ctx.actorId,
    },
  );
}

async function seedAutomations() {
  await ensureRowFresh(
    "automation",
    "easy_workflows",
    { tenant_id: TENANT_ID, name: "Invoice overdue → task" },
    {
      description: "Creates a follow-up task when an invoice is 14 days overdue",
      definition: {
        trigger: { type: "invoice.overdue", days: 14 },
        actions: [{ type: "create_task", title: "Collect {{invoice_number}}" }],
      },
      mode: "easy",
      enabled: true,
      created_by_email: "max@example.com",
    },
  );
  await ensureRowFresh(
    "automation",
    "easy_workflows",
    { tenant_id: TENANT_ID, name: "New lead → notify sales" },
    {
      description: "Notify commercial lead when a CRM lead is created",
      definition: { trigger: { type: "crm.lead.created" }, actions: [{ type: "notify_role", role: "Finance" }] },
      mode: "easy",
      enabled: true,
      created_by_email: "max@example.com",
    },
  );
}

async function seedPlanningNotes(ctx) {
  const { rows: people } = await client.query(
    `select id from public.planning_people where tenant_id = $1 limit 6`,
    [TENANT_ID],
  );
  for (let i = 0; i < people.length; i++) {
    await ensureRowFresh(
      "public",
      "planning_person_notes",
      { tenant_id: TENANT_ID, person_id: people[i].id },
      {
        note: i % 2 === 0 ? "Prefers early shift on concrete pours." : "Available for night closures in Oct.",
        person_kind: "EMPLOYEE",
        note_scope: "type:__ALL__::proj:__ALL__",
        project_id: ctx.projects[0]?.id ?? null,
        created_by: ctx.actorId,
      },
    );
  }
}

async function seedSiteLogPeople(ctx) {
  const { rows: entries } = await client.query(
    `select id, project_id from public.project_site_log_entries where tenant_id = $1`,
    [TENANT_ID],
  );
  const attendee = ctx.coded.find((e) => e.code === "MA-1005");
  if (!attendee) return;
  for (const e of entries) {
    await ensureRow(
      "public",
      "project_site_log_entry_attendees",
      { tenant_id: TENANT_ID, entry_id: e.id, user_id: ctx.actorId },
      { display_name: `${attendee.first_name} ${attendee.last_name}` },
    );
  }
}

async function main() {
  await client.connect();
  await client.query("set search_path to public, extensions");

  const { rows: t } = await client.query(`select name from public.tenants where id = $1`, [TENANT_ID]);
  if (!t[0]) throw new Error(`Mandant ${TENANT_ID} fehlt`);
  console.error(`[seed-demo-full] Mandant ${t[0].name} (${TENANT_ID})`);

  const ctx = await loadContext();
  console.error(`[seed-demo-full] ${ctx.employees.length} MA, ${ctx.projects.length} Projekte, Actor ${ctx.actorId}`);

  await section("plus-entitlements", () => seedPlus(ctx));
  await section("branding", () => seedBranding());
  await section("bank", () => seedBank(ctx));
  await section("contract-types", () => seedContractTypes());
  await section("leave", () => seedLeave(ctx));
  await section("assets", () => seedAssets(ctx));
  await section("hr-extras", () => seedHrExtras(ctx));
  await section("work-sessions", () => seedWorkSessions(ctx));
  await section("recruiting", () => seedRecruiting(ctx));
  let qualIds = {};
  await section("qualifications", async () => {
    qualIds = await seedQualifications(ctx);
  });
  await section("training", () => seedTraining(ctx, qualIds));
  await section("onboarding", () => seedOnboarding(ctx));
  await section("clothing", () => seedClothing(ctx));
  await section("capabilities", () => seedCapabilities(ctx));
  await section("tariffs", () => seedTariffs(ctx));
  await section("finance-docs", () => seedFinanceDocs(ctx));
  await section("vendor-payment-runs", () => seedVendorPaymentRuns(ctx));
  await section("notes", () => seedNotes(ctx));
  await section("documents", () => seedDocuments(ctx));
  await section("tasks", () => seedTasks(ctx));
  await section("support", () => seedSupport(ctx));
  await section("mail-chrome", () => seedMailChrome(ctx));
  await section("automations", () => seedAutomations());
  await section("planning-notes", () => seedPlanningNotes(ctx));
  await section("site-log-people", () => seedSiteLogPeople(ctx));

  console.log(JSON.stringify({ tenant: t[0].name, tenant_id: TENANT_ID, inserted: counters, failures }, null, 2));
  if (failures.length) process.exitCode = 2;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => client.end());
