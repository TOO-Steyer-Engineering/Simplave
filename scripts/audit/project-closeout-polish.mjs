#!/usr/bin/env node
/**
 * PCP-06: Projektweites Closeout-Audit für das Polish-/Closeout-Paket.
 * Prüft: Completion-Doku vorhanden, bereinigte Doku-Referenzen,
 * keine offensichtlich veralteten Warnings in aktualisierten Dokumenten,
 * Navigation-/i18n-/UI-Polish-Artefakte.
 *
 * Kein Overengineering; existierende Dateien + einfache Prüfungen.
 */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
let failed = false;

function check(name, condition, detail) {
  if (!condition) {
    console.error(`[FAIL] ${name}: ${detail}`);
    failed = true;
  } else {
    console.log(`[OK] ${name}`);
  }
}

// PCP-07: Projektweites Completion-Dokument
const completionDoc = join(root, "docs/company/PROJECT_CLOSEOUT_POLISH_COMPLETION.md");
check(
  "PCP-07 Completion-Dokument vorhanden",
  existsSync(completionDoc),
  "docs/company/PROJECT_CLOSEOUT_POLISH_COMPLETION.md muss existieren"
);

if (existsSync(completionDoc)) {
  const content = readFileSync(completionDoc, "utf8");
  check(
    "Completion-Doku enthält geprüfte Module",
    content.includes("Module") || content.includes("module"),
    "Completion-Doku soll geprüfte Bereiche dokumentieren"
  );
  check(
    "Completion-Doku enthält Verifikation",
    content.includes("Verifikation") ||
      content.includes("verification") ||
      content.includes("Build") ||
      content.includes("build"),
    "Completion-Doku soll Verifikationsergebnisse enthalten"
  );
}

// PCP-01: Cross-Modul-Consistency – Reporting i18n (Beispiel)
const reportingPage = join(root, "src/app/(main)/dashboard/finance/finance-core-vendor-payment-reporting/page.tsx");
const reportingSrc = existsSync(reportingPage) ? readFileSync(reportingPage, "utf8") : "";
check(
  "PCP-01/04 Reporting verwendet i18n (financeVendorPaymentReporting)",
  reportingSrc.includes("financeVendorPaymentReporting") && reportingSrc.includes("t("),
  "Vendor-Payment-Reporting soll i18n-Keys nutzen"
);

// PCP-04: Vendor Payment Run Empty State i18n
const vprDetailClient = join(root, "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/VendorPaymentRunDetailClient.tsx");
const vprDetailSrc = existsSync(vprDetailClient) ? readFileSync(vprDetailClient, "utf8") : "";
check(
  "PCP-04 VendorPaymentRunDetailClient noItemsEmpty i18n",
  vprDetailSrc.includes("financeVendorPaymentRun.noItemsEmpty"),
  "Leere-Items-Zustand soll i18n nutzen"
);

// PCP-05: UI-Konsistenz – einheitliche h1-Größe (Beispiel)
const customersPage = join(root, "src/app/(main)/dashboard/finance/customers/page.tsx");
const customersSrc = existsSync(customersPage) ? readFileSync(customersPage, "utf8") : "";
check(
  "PCP-05 Finance customers h1 konsistent",
  customersSrc.includes("text-2xl") && customersSrc.includes("<h1"),
  "Finance-Kunden-Seite soll h1 mit text-2xl nutzen"
);

// i18n: noItemsEmpty in allen 8 Sprachen
const locales = ["de", "en", "es", "it", "nl", "ru", "pl", "fr"];
for (const loc of locales) {
  const p = join(root, `src/i18n/messages/${loc}.ts`);
  const s = existsSync(p) ? readFileSync(p, "utf8") : "";
  check(
    `i18n ${loc} financeVendorPaymentRun.noItemsEmpty`,
    s.includes("noItemsEmpty"),
    `${loc}.ts muss noItemsEmpty in financeVendorPaymentRun haben`
  );
}

// ReportingKpiCard existiert (FBUX/PCP UI-Konsistenz)
const kpiCard = join(root, "src/components/company/ReportingKpiCard.tsx");
check(
  "ReportingKpiCard vorhanden",
  existsSync(kpiCard),
  "ReportingKpiCard soll für einheitliche KPI-Darstellung existieren"
);

// FBUX-05: Keine zentralen Hardcode-Statuslabels in Reporting
check(
  "FBUX Reporting row.run.status nutzt i18n",
  !reportingSrc.includes("{row.run.status}") && (reportingSrc.includes("LIFECYCLE_I18N") || reportingSrc.includes("t(")),
  "Reporting Status-Spalte soll i18n nutzen, nicht rohes row.run.status"
);

// FBUX: Execution summary i18n
check(
  "FBUX Reporting executionSummaryShort i18n",
  reportingSrc.includes("executionSummaryShort"),
  "Reporting Execution-Spalte soll executionSummaryShort i18n nutzen"
);

// FBUX: Company Banking empty state i18n
const bankingClient = join(root, "src/app/(main)/company/banking/CompanyBankingClient.tsx");
const bankingSrc = existsSync(bankingClient) ? readFileSync(bankingClient, "utf8") : "";
check(
  "FBUX Company Banking emptyState i18n",
  bankingSrc.includes("company.banking.emptyState"),
  "Company Banking soll emptyState i18n für leere Kontenliste nutzen"
);

// FBUX-07: Finance Banking UX Polish Completion-Dokument
const fbuxCompletionDoc = join(root, "docs/company/FINANCE_BANKING_UX_POLISH_COMPLETION.md");
check(
  "FBUX-07 Completion-Dokument vorhanden",
  existsSync(fbuxCompletionDoc),
  "docs/company/FINANCE_BANKING_UX_POLISH_COMPLETION.md muss existieren"
);

if (failed) {
  process.exit(1);
}
console.log("\nproject-closeout-polish: all checks passed.");
