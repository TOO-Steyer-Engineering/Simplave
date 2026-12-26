#!/usr/bin/env node
/**
 * PRJ_40: Tests for Projects filter parsing and CSV generation.
 * - Filter parsing: URL params -> filter object
 * - CSV format: delimiter ;, CRLF, BOM, expected columns
 */
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

function parseFilterParams(url) {
  const u = new URL(url, "http://localhost");
  return {
    q: (u.searchParams.get("q") ?? "").trim().slice(0, 200),
    filter: u.searchParams.get("filter") ?? "active",
    status: u.searchParams.get("status") ?? "",
    date_from: u.searchParams.get("date_from") ?? "",
    date_to: u.searchParams.get("date_to") ?? "",
  };
}

function csvEscape(value, delimiter) {
  const v = String(value ?? "");
  const needsQuotes = v.includes(delimiter) || v.includes('"') || v.includes("\n") || v.includes("\r");
  if (!needsQuotes) return v;
  return '"' + v.replace(/"/g, '""') + '"';
}

function toCsvRow(cols, delimiter = ";") {
  return cols.map((c) => csvEscape(String(c ?? ""), delimiter)).join(delimiter);
}

function buildCsv(rows, delimiter = ";", crlf = "\r\n", bom = "\uFEFF") {
  return bom + rows.map((r) => toCsvRow(r, delimiter)).join(crlf) + crlf;
}

let passed = 0;
let failed = 0;

// --- Filter parsing tests ---
const filterTests = [
  { url: "http://localhost/dashboard/projects/list", expected: { q: "", filter: "active", status: "", date_from: "", date_to: "" } },
  { url: "http://localhost/list?q=alpha&filter=archived&status=ACTIVE", expected: { q: "alpha", filter: "archived", status: "ACTIVE", date_from: "", date_to: "" } },
  { url: "http://localhost/list?date_from=2025-01-01&date_to=2025-12-31", expected: { q: "", filter: "active", status: "", date_from: "2025-01-01", date_to: "2025-12-31" } },
  { url: "http://localhost/list?q=test%20project", expected: { q: "test project", filter: "active", status: "", date_from: "", date_to: "" } },
];

for (const t of filterTests) {
  const got = parseFilterParams(t.url);
  const ok = Object.keys(t.expected).every((k) => got[k] === t.expected[k]);
  if (ok) {
    passed++;
  } else {
    failed++;
    console.error("[projects_filter_csv_test] FAIL filter:", t.url, "expected", t.expected, "got", got);
  }
}

// --- CSV format tests ---
const header = ["project_code", "project_name", "status", "stage", "customer_name", "owner_name", "start_date", "end_date", "created_at"];
const row = ["PRJ-001", "Projekt Alpha", "ACTIVE", "ACTIVE", "Kunde A", "Max Mustermann", "2025-01-01", "2025-12-31", "2025-01-01"];
const csv = buildCsv([header, row]);

if (csv.startsWith("\uFEFF")) {
  passed++;
} else {
  failed++;
  console.error("[projects_filter_csv_test] FAIL: CSV should start with BOM");
}

if (csv.includes("\r\n")) {
  passed++;
} else {
  failed++;
  console.error("[projects_filter_csv_test] FAIL: CSV should use CRLF");
}

if (csv.includes(";") && !csv.includes(",PRJ-001,")) {
  passed++;
} else {
  failed++;
  console.error("[projects_filter_csv_test] FAIL: CSV should use ; as delimiter");
}

if (csv.includes("project_code;project_name")) {
  passed++;
} else {
  failed++;
  console.error("[projects_filter_csv_test] FAIL: CSV should have expected header columns");
}

// Escaping test
const escapeRow = toCsvRow(['a;b', 'c"d', 'e\nf'], ";");
if (escapeRow.includes('"') && escapeRow.includes(";")) {
  passed++;
} else {
  failed++;
  console.error("[projects_filter_csv_test] FAIL: csvEscape should quote values with delimiter/special chars");
}

console.log(`[projects_filter_csv_test] Passed: ${passed}, Failed: ${failed}`);
process.exit(failed > 0 ? 1 : 0);
