#!/usr/bin/env node
/**
 * Repariert finance.customers, customer_contacts, vendor_contacts und free_contacts
 * für die Test-Umgebung (Hauptkontakte, USt-ID, zentrale E-Mail/Hotline, Kontakt-Volumen).
 *
 * Nutzen wenn die Legacy-Backfill-Migration Firmennamen statt Ansprechpartner gesetzt hat.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { EXTRA_VENDORS } from "./finance-contact-seed-data.mjs";
import { createContactBookSeeder } from "./finance-contact-seed.mjs";
import { readRuntimeDatabaseUrl } from "./lib/runtime-config-database.mjs";

const ROOT = process.cwd();
const TEST_ENV_TENANT_NAME = process.env.TEST_ENV_TENANT_NAME || "Test Environment";
const EXTRA_TENANT_NAMES = (process.env.FINANCE_CONTACT_TENANT_NAMES || "Nordbau Hoch- und Tiefbau GmbH")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.env.SUPABASE_DB_URL) return process.env.SUPABASE_DB_URL;
  try {
    const cfg = JSON.parse(readFileSync(path.join(ROOT, "data", "runtime-config.json"), "utf8"));
    return readRuntimeDatabaseUrl(cfg);
  } catch {
    return null;
  }
}

const CUSTOMERS = [
  {
    alias: "SW",
    name: "Stadtwerke Hamburg AG",
    customer_number: "C-10001",
    legal_name: "Stadtwerke Hamburg Aktiengesellschaft",
    email: "rechnungseingang@stadtwerke-hamburg.example",
    phone: "+49 40 23800-0",
    vat_id: "DE118528822",
    tax_number: "27/042/12345",
    payment_terms: "30 Tage netto",
    contact_name: "Sabine Krämer",
    contact_email: "s.kraemer@stadtwerke-hamburg.example",
    contact_phone: "+49 40 23800-4412",
    contact_role: "Leiterin Kreditorenbuchhaltung",
  },
  {
    alias: "WBG",
    name: "Wohnbaugenossenschaft Altona eG",
    customer_number: "C-10002",
    legal_name: "Wohnbaugenossenschaft Altona eG",
    email: "buchhaltung@wbg-altona.example",
    phone: "+49 40 39901-12",
    vat_id: "DE214876309",
    tax_number: "17/441/00892",
    payment_terms: "14 Tage netto",
    contact_name: "Thomas Engel",
    contact_email: "t.engel@wbg-altona.example",
    contact_phone: "+49 40 39901-18",
    contact_role: "Buchhaltung",
  },
  {
    alias: "LZN",
    name: "Logistikzentrum Nord GmbH & Co. KG",
    customer_number: "C-10003",
    legal_name: "Logistikzentrum Nord GmbH & Co. KG",
    email: "kreditoren@lzn-nord.example",
    phone: "+49 40 5229-300",
    vat_id: "DE298654231",
    tax_number: "22/815/04401",
    payment_terms: "30 Tage netto",
    contact_name: "Martina Voigt",
    contact_email: "m.voigt@lzn-nord.example",
    contact_phone: "+49 40 5229-318",
    contact_role: "Einkauf & Projektabrechnung",
  },
  {
    alias: "UKE",
    name: "Klinikum Eppendorf gGmbH",
    customer_number: "C-10004",
    legal_name: "Universitätsklinikum Eppendorf gemeinnützige GmbH",
    email: "fibu@uke-eppendorf.example",
    phone: "+49 40 7410-0",
    vat_id: "DE136442018",
    tax_number: "27/042/55678",
    payment_terms: "45 Tage netto",
    contact_name: "Dr. Henrik Scholz",
    contact_email: "h.scholz@uke-eppendorf.example",
    contact_phone: "+49 40 7410-5820",
    contact_role: "Leiter Finanzbuchhaltung",
  },
  {
    alias: "HIM",
    name: "Hanseatische Immobilien AG",
    customer_number: "C-10005",
    legal_name: "Hanseatische Immobilien AG",
    email: "rechnungen@hanse-immobilien.example",
    phone: "+49 451 6109-0",
    vat_id: "DE257801934",
    tax_number: "21/290/33441",
    payment_terms: "30 Tage netto",
    contact_name: "Julia Neumann",
    contact_email: "j.neumann@hanse-immobilien.example",
    contact_phone: "+49 451 6109-224",
    contact_role: "Projektbuchhaltung",
  },
  {
    alias: "HBB",
    name: "Hafenbetrieb Bremerhaven AöR",
    customer_number: "C-10006",
    legal_name: "Hafenbetrieb Bremerhaven Anstalt öffentlichen Rechts",
    email: "kreditorenbuchhaltung@hafen-bhv.example",
    phone: "+49 471 596-0",
    vat_id: "DE189023567",
    tax_number: "24/512/19833",
    payment_terms: "30 Tage netto",
    contact_name: "Ralf Dietrich",
    contact_email: "r.dietrich@hafen-bhv.example",
    contact_phone: "+49 471 596-412",
    contact_role: "Kreditorenbuchhaltung",
  },
  {
    alias: "SPA",
    name: "Schmidt & Partner Architekten",
    customer_number: "C-10007",
    legal_name: "Schmidt & Partner Architekten PartG mbB",
    email: "office@schmidt-partner.example",
    phone: "+49 431 88012-0",
    vat_id: "DE321567890",
    tax_number: "20/295/77102",
    payment_terms: "14 Tage netto",
    contact_name: "Katharina Schmidt",
    contact_email: "k.schmidt@schmidt-partner.example",
    contact_phone: "+49 431 88012-11",
    contact_role: "Geschäftsführung",
  },
  {
    alias: "EHM",
    name: "Einzelhandel Meyer KG",
    customer_number: "C-10008",
    legal_name: "Einzelhandel Meyer KG",
    email: "verwaltung@meyer-handel.example",
    phone: "+49 40 4321-77",
    vat_id: "DE412398765",
    tax_number: "17/441/22901",
    payment_terms: "14 Tage netto",
    contact_name: "Lars Meyer",
    contact_email: "l.meyer@meyer-handel.example",
    contact_phone: "+49 40 4321-77",
    contact_role: "Inhaber",
  },
  {
    alias: "UNI",
    name: "Universität zu Lübeck",
    customer_number: "C-10009",
    legal_name: "Universität zu Lübeck",
    email: "drittmittel@uni-luebeck.example",
    phone: "+49 451 3101-0",
    vat_id: "DE813456789",
    tax_number: "21/290/88001",
    payment_terms: "60 Tage netto",
    contact_name: "Prof. Dr. Anke Brenner",
    contact_email: "a.brenner@uni-luebeck.example",
    contact_phone: "+49 451 3101-5201",
    contact_role: "Drittmittelverwaltung",
  },
  {
    alias: "BBR",
    name: "Bäckerei Brandt GmbH",
    customer_number: "C-10010",
    legal_name: "Bäckerei Brandt GmbH",
    email: "info@baeckerei-brandt.example",
    phone: "+49 4101 5567-0",
    vat_id: "DE224567891",
    tax_number: "18/290/44102",
    payment_terms: "14 Tage netto",
    contact_name: "Stefan Brandt",
    contact_email: "s.brandt@baeckerei-brandt.example",
    contact_phone: "+49 4101 5567-12",
    contact_role: "Geschäftsführung",
  },
];

const BASE_VENDORS = [
  { alias: "HOL", name: "Holcim Baustoff Nord GmbH", vendor_number: "V-20001", legal_name: "Holcim Baustoff Nord GmbH", status: "active", payment_terms: "30 Tage netto", vat_id: "DE811245789", tax_number: "22/815/03127", email: "info@holcim-nord.example", phone: "+49 40 7569-0", contact_name: "Petra Lindqvist", contact_email: "auftrag@holcim-nord.example", contact_phone: "+49 40 7569-200", contact_role: "Vertrieb Innendienst" },
  { alias: "HBN", name: "Hagebau Nord GmbH", vendor_number: "V-20002", legal_name: "Hagebau Handelsgesellschaft Nord mbH", status: "active", payment_terms: "14 Tage netto", vat_id: "DE116532978", tax_number: "30/410/22118", email: "zentrale@hagebau-nord.example", phone: "+49 4101 3370-0", contact_name: "Jörg Petersen", contact_email: "fachhandel@hagebau-nord.example", contact_phone: "+49 4101 3370-12", contact_role: "Kundenbetreuung" },
  { alias: "GBW", name: "Gerüstbau Weber & Söhne GmbH", vendor_number: "V-20003", legal_name: "Gerüstbau Weber & Söhne GmbH", status: "active", payment_terms: "21 Tage netto", vat_id: "DE254118903", tax_number: "27/120/55410", email: "info@geruestbau-weber.example", phone: "+49 40 6688-0", contact_name: "Andreas Weber", contact_email: "dispo@geruestbau-weber.example", contact_phone: "+49 40 6688-12", contact_website: "https://geruestbau-weber.example", contact_role: "Disposition" },
  { alias: "EKR", name: "Elektrotechnik Krause GmbH", vendor_number: "V-20004", legal_name: "Elektrotechnik Krause GmbH", status: "active", payment_terms: "30 Tage netto", vat_id: "DE298776510", tax_number: "31/220/14098", email: "buero@elektro-krause.example", phone: "+49 451 7012-0", contact_name: "Sabine Krause", contact_email: "buero@elektro-krause.example", contact_phone: "+49 451 7012-30", contact_role: "Projektleitung" },
  { alias: "SHN", name: "Sanitär Heizung Nord KG", vendor_number: "V-20005", legal_name: "Sanitär Heizung Nord KG", status: "active", payment_terms: "14 Tage netto", vat_id: "DE177450932", tax_number: "26/315/77620", email: "service@shk-nord.example", phone: "+49 40 8890-0", contact_name: "Markus Thoben", contact_email: "service@shk-nord.example", contact_phone: "+49 40 8890-44", contact_role: "Auftragsannahme" },
  { alias: "MPM", name: "Mietpark Baumaschinen Meyer", vendor_number: "V-20006", legal_name: "Mietpark Baumaschinen Meyer e.K.", status: "active", payment_terms: "Sofort netto", vat_id: "DE301229874", tax_number: "29/118/66301", email: "vermietung@mietpark-meyer.example", phone: "+49 4106 7733-0", contact_name: "Frank Meyer", contact_email: "vermietung@mietpark-meyer.example", contact_phone: "+49 4106 7733-8", contact_role: "Vermietung" },
  { alias: "AHH", name: "Asphalt Hamburg GmbH", vendor_number: "V-20007", legal_name: "Asphalt Hamburg GmbH", status: "active", payment_terms: "30 Tage netto", vat_id: "DE143908277", tax_number: "24/512/19833", email: "verkauf@asphalt-hamburg.example", phone: "+49 40 7900-0", contact_name: "Olaf Brinkmann", contact_email: "verkauf@asphalt-hamburg.example", contact_phone: "+49 40 7900-88", contact_role: "Vertrieb" },
  { alias: "ARO", name: "Abbruch & Recycling Ost GmbH", vendor_number: "V-20008", legal_name: "Abbruch & Recycling Ost GmbH", status: "inactive", payment_terms: "30 Tage netto", vat_id: "DE266015488", tax_number: "28/210/40177", email: "kontakt@abbruch-ost.example", phone: "+49 4101 6620-0", contact_name: "Heiko Stamm", contact_email: "kontakt@abbruch-ost.example", contact_phone: "+49 4101 6620-7", contact_role: "Kalkulation" },
  { alias: "TSS", name: "Transport Schmidt Spedition", vendor_number: "V-20009", legal_name: "Transport Schmidt Spedition GmbH & Co. KG", status: "active", payment_terms: "14 Tage netto", vat_id: "DE190334776", tax_number: "25/417/30992", email: "dispo@transport-schmidt.example", phone: "+49 40 5510-0", contact_name: "Birgit Schmidt", contact_email: "dispo@transport-schmidt.example", contact_phone: "+49 40 5510-90", contact_role: "Disposition" },
  { alias: "BBN", name: "Bürobedarf Nordost GmbH", vendor_number: "V-20010", legal_name: "Bürobedarf Nordost GmbH", status: "blocked", payment_terms: "14 Tage netto", vat_id: "DE205617340", tax_number: "23/610/88204", email: "service@buerobedarf-nordost.example", phone: "+49 40 4400-0", contact_name: "Carola Hansen", contact_email: "service@buerobedarf-nordost.example", contact_phone: "+49 40 4400-15", contact_role: "Kundenservice" },
];

const VENDORS = [...BASE_VENDORS, ...EXTRA_VENDORS];

function ident(name) {
  return '"' + String(name).replace(/"/g, '""') + '"';
}
function qualified(schema, table) {
  return `${ident(schema)}.${ident(table)}`;
}

const columnCache = new Map();
async function getColumns(client, schema, table) {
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

async function ensureRowFresh(client, schema, table, match, extra = {}, idColumn = "id") {
  const matchKeys = Object.keys(match);
  const where = matchKeys.map((k, i) => `${ident(k)} = $${i + 1}`).join(" and ");
  const sel = await client.query(
    `select ${ident(idColumn)} as id from ${qualified(schema, table)} where ${where} limit 1`,
    matchKeys.map((k) => match[k]),
  );
  let id = sel.rows[0]?.id;
  const cols = await getColumns(client, schema, table);
  const row = { ...match, ...extra };
  const useKeys = Object.keys(row).filter((k) => cols.has(k));

  if (!id) {
    const colSql = useKeys.map(ident).join(", ");
    const placeholders = useKeys.map((_, i) => `$${i + 1}`).join(", ");
    const ins = await client.query(
      `insert into ${qualified(schema, table)} (${colSql}) values (${placeholders}) returning ${ident(idColumn)} as id`,
      useKeys.map((k) => row[k]),
    );
    id = ins.rows[0].id;
  } else {
    const updates = Object.entries(extra).filter(([k]) => cols.has(k));
    if (updates.length > 0) {
      const setSql = updates.map(([k], i) => `${ident(k)} = $${i + 1}`).join(", ");
      const whereSql = matchKeys.map((k, i) => `${ident(k)} = $${updates.length + i + 1}`).join(" and ");
      await client.query(
        `update ${qualified(schema, table)} set ${setSql} where ${whereSql}`,
        [...updates.map(([, v]) => v), ...matchKeys.map((k) => match[k])],
      );
    }
  }
  return id;
}

async function main() {
  const databaseUrl = loadDatabaseUrl();
  if (!databaseUrl) {
    console.error("Keine DATABASE_URL — runtime-config.json oder Umgebungsvariable setzen.");
    process.exit(1);
  }

  const client = new Client({ connectionString: databaseUrl, application_name: "repair_finance_contacts" });
  await client.connect();

  const tenantRes = await client.query(
    `select id, name from public.tenants
     where name = $1 or name = any($2::text[])
     order by case when name = $1 then 0 else 1 end, name`,
    [TEST_ENV_TENANT_NAME, EXTRA_TENANT_NAMES],
  );
  if (tenantRes.rows.length === 0) {
    console.error(`Kein Tenant "${TEST_ENV_TENANT_NAME}" (oder Zusatz-Tenants) gefunden.`);
    process.exit(1);
  }

  const contactBook = createContactBookSeeder({
    client,
    bump: () => {},
    ensureRowFresh: (schema, table, match, extra, idColumn) =>
      ensureRowFresh(client, schema, table, match, extra, idColumn),
    qualified,
  });

  for (const tenant of tenantRes.rows) {
    const tenantId = tenant.id;
    console.log(`\n→ Tenant: ${tenant.name}`);

    for (const v of VENDORS) {
      await ensureRowFresh(
        client,
        "finance",
        "vendors",
        { tenant_id: tenantId, name: v.name },
        {
          vendor_number: v.vendor_number,
          legal_name: v.legal_name,
          status: v.status,
          default_currency_code: "EUR",
          default_language_code: "de-DE",
          payment_terms: v.payment_terms,
          vat_id: v.vat_id,
          tax_number: v.tax_number,
          email: v.email,
          phone: v.phone,
        },
      );
    }

    const stats = await contactBook.seedContactBook(tenantId, CUSTOMERS, VENDORS);
    console.table(stats);
  }

  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
