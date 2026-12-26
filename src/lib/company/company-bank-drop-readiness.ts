/**
 * PLDG-01: Verbindliche Drop-Readiness-Auswertung für physischen Legacy-Drop.
 * Zentrale, testbare Klassifikation: GO / WARNING / BLOCKED.
 */

/** PLDG-01: Strikte Status-Typen */
export type CompanyBankDropReadinessStatus = "go" | "warning" | "blocked";

/** Stabile Check-IDs für reproduzierbare Auswertung */
export const DROP_READINESS_CHECK_IDS = {
  reviews_open: "reviews_open",
  legacy_runtime_usage: "legacy_runtime_usage",
  bootstrap_dependency_open: "bootstrap_dependency_open",
  missing_company_primary: "missing_company_primary",
  inactive_primary_conflict: "inactive_primary_conflict",
  orphan_bank_accounts: "orphan_bank_accounts",
} as const;

export type DropReadinessCheckId = (typeof DROP_READINESS_CHECK_IDS)[keyof typeof DROP_READINESS_CHECK_IDS];

export type DropReadinessCheck = {
  id: DropReadinessCheckId;
  passed: boolean;
  severity: "blocker" | "warning" | "info";
  message: string;
  detail?: string;
};

export type CompanyBankDropReadinessResult = {
  status: CompanyBankDropReadinessStatus;
  summary: string;
  checks: DropReadinessCheck[];
  counts: {
    reviewsOpen: number;
    tenantsWithoutPrimary: number;
    blockingChecks: number;
    warningChecks: number;
  };
  reviewedAt?: string;
  nextSteps: string[];
};

/** Erlaubte Pfade für Legacy-Referenzen (nur Migrationen, Reports, Doku) */
const ALLOWED_LEGACY_REFERENCES = [
  "database/migrations/",
  "scripts/audit/",
  "scripts/company/",
  "docs/company/",
  "__tests__",
  ".test.",
  ".test.ts",
  ".test.tsx",
  "company-bank-drop-readiness",
  "company-bank-legacy",
  "COMPANY_BANK_",
  "company_bank_",
];

/** Produktive Code-Pfade, die Legacy-Nutzung verbieten */
const PROHIBITED_PATHS = [
  "src/app/",
  "src/lib/company/defaults.ts",
  "src/lib/company/effective-context.ts",
  "src/lib/company/snapshot.ts",
  "src/lib/company/document-chain.ts",
  "src/app/(main)/company/profile/",
  "src/app/(main)/company/legal-entities/",
];

/**
 * Statische Code-Prüfung: Gibt es produktiven Legacy-Read?
 * Sucht in bekannten Dateien nach tenant_settings.bank_* / legal_entity.bank_*.
 */
function checkLegacyRuntimeUsage(
  fileContentByPath: Map<string, string>
): DropReadinessCheck {
  const prohibitedPatterns = [
    /tenant_settings[^)]*\.(bank_iban|bank_bic|bank_name)/,
    /\.from\s*\(\s*["']tenant_settings["']\s*\)[\s\S]*?\.select\s*\([^)]*bank_(?:iban|bic|name)/,
    /hr_core_legal_entities[^)]*\.(bank_iban|bank_bic|bank_name)/,
    /\.from\s*\(\s*["']hr_core_legal_entities["']\s*\)[\s\S]*?\.select\s*\([^)]*bank_(?:iban|bic|name)/,
  ];

  for (const [path, content] of fileContentByPath) {
    const isAllowed = ALLOWED_LEGACY_REFERENCES.some((a) => path.includes(a));
    if (isAllowed) continue;

    const isProhibited = PROHIBITED_PATHS.some((p) => path.includes(p));
    if (!isProhibited) continue;

    for (const pattern of prohibitedPatterns) {
      if (pattern.test(content)) {
        return {
          id: DROP_READINESS_CHECK_IDS.legacy_runtime_usage,
          passed: false,
          severity: "blocker",
          message: "Produktiver Code greift auf Legacy-Bankfelder zu",
          detail: path,
        };
      }
    }
  }

  return {
    id: DROP_READINESS_CHECK_IDS.legacy_runtime_usage,
    passed: true,
    severity: "blocker",
    message: "Kein produktiver Legacy-Read in app/lib",
  };
}

/**
 * Synthetische Auswertung aus übergebenen Daten.
 * Für Tests und Server-seitige Auswertung (mit DB-Daten).
 */
export function evaluateDropReadiness(params: {
  reviewsOpenCount: number;
  tenantsWithoutPrimaryCount: number;
  hasLegacyRuntimeUsage: boolean;
  hasBootstrapDependencyBlockingDrop: boolean;
  hasInactivePrimaryConflict: boolean;
  orphanBankAccountCount: number;
  fileContentByPath?: Map<string, string>;
}): CompanyBankDropReadinessResult {
  const checks: DropReadinessCheck[] = [];

  const legacyCheck =
    params.fileContentByPath !== undefined
      ? checkLegacyRuntimeUsage(params.fileContentByPath)
      : {
          id: DROP_READINESS_CHECK_IDS.legacy_runtime_usage,
          passed: !params.hasLegacyRuntimeUsage,
          severity: "blocker" as const,
          message: params.hasLegacyRuntimeUsage
            ? "Produktiver Legacy-Read erkannt"
            : "Kein produktiver Legacy-Read",
        };
  checks.push(legacyCheck);

  const reviewsCheck: DropReadinessCheck = {
    id: DROP_READINESS_CHECK_IDS.reviews_open,
    passed: params.reviewsOpenCount === 0,
    severity: params.reviewsOpenCount > 0 ? "warning" : "info",
    message:
      params.reviewsOpenCount > 0
        ? `${params.reviewsOpenCount} offene Review-Fälle`
        : "Keine offenen Reviews",
    detail: params.reviewsOpenCount > 0 ? String(params.reviewsOpenCount) : undefined,
  };
  checks.push(reviewsCheck);

  const bootstrapCheck: DropReadinessCheck = {
    id: DROP_READINESS_CHECK_IDS.bootstrap_dependency_open,
    passed: !params.hasBootstrapDependencyBlockingDrop,
    severity: params.hasBootstrapDependencyBlockingDrop ? "blocker" : "info",
    message: params.hasBootstrapDependencyBlockingDrop
      ? "Bootstrap-Migrationen hängen noch von Legacy-Spalten ab"
      : "Bootstrap-Abhängigkeit dokumentiert, Drop technisch möglich",
  };
  checks.push(bootstrapCheck);

  const missingPrimaryCheck: DropReadinessCheck = {
    id: DROP_READINESS_CHECK_IDS.missing_company_primary,
    passed: params.tenantsWithoutPrimaryCount === 0,
    severity: params.tenantsWithoutPrimaryCount > 0 ? "warning" : "info",
    message:
      params.tenantsWithoutPrimaryCount > 0
        ? `${params.tenantsWithoutPrimaryCount} Tenants ohne company-Primärkonto`
        : "Alle Tenants haben company-Primärkonto",
    detail: params.tenantsWithoutPrimaryCount > 0 ? String(params.tenantsWithoutPrimaryCount) : undefined,
  };
  checks.push(missingPrimaryCheck);

  const inactiveConflictCheck: DropReadinessCheck = {
    id: DROP_READINESS_CHECK_IDS.inactive_primary_conflict,
    passed: !params.hasInactivePrimaryConflict,
    severity: params.hasInactivePrimaryConflict ? "warning" : "info",
    message: params.hasInactivePrimaryConflict
      ? "Inkonsistenter Primärkonto-Zustand erkannt"
      : "Keine Primärkonto-Konflikte",
  };
  checks.push(inactiveConflictCheck);

  const orphanCheck: DropReadinessCheck = {
    id: DROP_READINESS_CHECK_IDS.orphan_bank_accounts,
    passed: params.orphanBankAccountCount === 0,
    severity: params.orphanBankAccountCount > 0 ? "warning" : "info",
    message:
      params.orphanBankAccountCount > 0
        ? `${params.orphanBankAccountCount} verwaiste location/legal_entity-Verweise`
        : "Keine verwaisten Bank-Verweise",
    detail: params.orphanBankAccountCount > 0 ? String(params.orphanBankAccountCount) : undefined,
  };
  checks.push(orphanCheck);

  const blockingChecks = checks.filter((c) => !c.passed && c.severity === "blocker");
  const warningChecks = checks.filter((c) => !c.passed && c.severity === "warning");

  let status: CompanyBankDropReadinessStatus = "go";
  const nextSteps: string[] = [];

  if (blockingChecks.length > 0) {
    status = "blocked";
    nextSteps.push(
      ...blockingChecks.map((c) => `Blocker beheben: ${c.message}${c.detail ? ` (${c.detail})` : ""}`)
    );
  }

  if (warningChecks.length > 0 && status !== "blocked") {
    status = "warning";
    nextSteps.push(
      ...warningChecks.map((c) => `Warnung prüfen: ${c.message}${c.detail ? ` (${c.detail})` : ""}`)
    );
  }

  if (status === "go") {
    nextSteps.push("Alle Checks bestanden. Physischer DROP kann bei Bedarf ausgeführt werden.");
  }

  let summary: string;
  if (status === "blocked") {
    summary = `BLOCKED: ${blockingChecks.length} Blocker verhindern den physischen DROP.`;
  } else if (status === "warning") {
    summary = `WARNING: ${warningChecks.length} offene Punkte. DROP möglich, aber manuell prüfen.`;
  } else {
    summary = "GO: Drop-Readiness erreicht. Physischer DROP freigegeben.";
  }

  return {
    status,
    summary,
    checks,
    counts: {
      reviewsOpen: params.reviewsOpenCount,
      tenantsWithoutPrimary: params.tenantsWithoutPrimaryCount,
      blockingChecks: blockingChecks.length,
      warningChecks: warningChecks.length,
    },
    reviewedAt: new Date().toISOString(),
    nextSteps,
  };
}
