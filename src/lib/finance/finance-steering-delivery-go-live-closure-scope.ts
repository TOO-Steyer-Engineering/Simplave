/**
 * Closure 02/13 — Finance Steering Delivery Go-Live: typisierte Kriterien-Registry.
 * Quelle: `finance_projects_closure_02_of_13_steering_delivery_go_live.json` (DLV-02-03).
 * Audit-/Closure-Prep only — keine Laufzeitlogik.
 */

export type DeliveryGoLiveCriterionArea =
  | "migrations"
  | "outbox_digest_ops"
  | "cron_auth"
  | "mail_provider"
  | "service_role_diagnostics"
  | "heartbeat_recovery"
  | "tri_state_a12d"
  | "push_abgrenzung";

export type DeliveryGoLiveEvidenceStatus =
  | "nachgewiesen"
  | "teilweise nachgewiesen"
  | "nur lokal nachgewiesen"
  | "remote offen"
  | "blocked"
  | "conditional_ready"
  | "go_live_ready"
  | "bewusst ausgeschlossen";

export type DeliveryGoLiveRiskLevel = "niedrig" | "mittel" | "hoch" | "kritisch";

export type DeliveryGoLiveCriterion = {
  readonly id: string;
  readonly criterion: string;
  readonly area: DeliveryGoLiveCriterionArea;
  readonly codeOrDocPaths: readonly string[];
  readonly localEvidenceSummary: string;
  readonly remoteEvidenceSummary: string;
  readonly status: DeliveryGoLiveEvidenceStatus;
  readonly risk: DeliveryGoLiveRiskLevel;
  readonly blocking: boolean;
  readonly nextAction: string;
};

/**
 * Geprüfte Kriterien — vollständige tabellarische Form in
 * `docs/finance/FINANCE_STEERING_DELIVERY_GO_LIVE_CHECK_MATRIX.md`.
 */
export const FINANCE_STEERING_DELIVERY_GO_LIVE_CRITERIA: readonly DeliveryGoLiveCriterion[] = [
  {
    id: "migrations-remote",
    criterion: "Remote-Migrationsabgleich Steering A8–A12c",
    area: "migrations",
    codeOrDocPaths: [
      "docs/finance/FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md",
      "database/migrations/20260410140000_finance_steering_saved_views.sql",
      "database/migrations/20260503100000_finance_steering_a12c_channels.sql",
    ],
    localEvidenceSummary: "Steering-Migrationsdateien im Repo; Matrix-Vorlage §2.1 in GO_LIVE_REMOTE_ALIGNMENT.",
    remoteEvidenceSummary: "Nicht im Workspace; Betrieb füllt Remote-Spalte / supabase_migrations.",
    status: "remote offen",
    risk: "hoch",
    blocking: true,
    nextAction: "Remote-Liste gegen Repo-HEAD abgleichen laut GO_LIVE_REMOTE_ALIGNMENT §2.",
  },
  {
    id: "outbox-route",
    criterion: "Outbox Worker HTTP POST + Service Role + recoverStuckProcessing",
    area: "outbox_digest_ops",
    codeOrDocPaths: [
      "src/app/api/finance/steering/external-delivery/outbox/route.ts",
      "src/lib/finance/finance-steering-a11a-external-delivery.ts",
    ],
    localEvidenceSummary:
      "route.ts: authorizeCronRequest (CRON_SECRET Pflicht in production); createServiceRoleClient; processFinanceSteeringExternalDeliveryOutbox mit recoverStuckProcessing: true; financeSteeringA12aRecordJobHeartbeat.",
    remoteEvidenceSummary: "Cron-Aufruf in Zielumgebung nicht im Repo nachweisbar.",
    status: "nur lokal nachgewiesen",
    risk: "mittel",
    blocking: false,
    nextAction: "Cron in Prod mit Bearer gemäß RUNBOOK.",
  },
  {
    id: "digest-route",
    criterion: "Digest Worker HTTP POST + recoverClaims + Heartbeat",
    area: "outbox_digest_ops",
    codeOrDocPaths: [
      "src/app/api/finance/steering/external-delivery/digest/route.ts",
      "src/lib/finance/finance-steering-a12a-digest-delivery.ts",
      "src/lib/finance/finance-steering-a12a-job-heartbeat.ts",
    ],
    localEvidenceSummary:
      "digest/route.ts: CRON_SECRET-Gate; processFinanceSteeringA12aDigestDelivery mit recoverClaims: true; financeSteeringA12aRecordJobHeartbeat jobKind digest.",
    remoteEvidenceSummary: "Cron in Prod nicht im Repo nachweisbar.",
    status: "nur lokal nachgewiesen",
    risk: "mittel",
    blocking: false,
    nextAction: "Wie Outbox.",
  },
  {
    id: "cron-secret",
    criterion: "CRON_SECRET Auth-Muster für external-delivery",
    area: "cron_auth",
    codeOrDocPaths: [
      "src/app/api/finance/steering/external-delivery/outbox/route.ts",
      "src/app/api/finance/steering/external-delivery/digest/route.ts",
      "docs/finance/FINANCE_STEERING_GO_LIVE_RUNBOOK.md",
    ],
    localEvidenceSummary: "Beide Routen: authorizeCronRequest — Production ohne Secret = 503, sonst Bearer timing-safe.",
    remoteEvidenceSummary: "Secret-Setzung und Rotation in Secret-Store: Betrieb.",
    status: "remote offen",
    risk: "kritisch",
    blocking: true,
    nextAction: "CRON_SECRET in Prod setzen wenn automatisierter Worker gewünscht.",
  },
  {
    id: "mail-from-resend-tenant",
    criterion: "Mail-From, Resend, Tenant externe E-Mail",
    area: "mail_provider",
    codeOrDocPaths: [
      "docs/finance/FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md",
      "src/app/(main)/dashboard/settings/finance/steering-ops/page.tsx",
      "src/lib/mail/resend-provider.ts",
    ],
    localEvidenceSummary:
      "steering-ops: ERP_FINANCE_STEERING_MAIL_FROM, ResendMailProvider.validateConfig(), tenantExternalEmailAllowed aus Diagnostics.",
    remoteEvidenceSummary: "Echte Prod-Keys/DKIM nicht im Repo.",
    status: "remote offen",
    risk: "hoch",
    blocking: true,
    nextAction: "G3 aus RELEASE_READINESS_REMOTE erfüllen für Sofort-Mail.",
  },
  {
    id: "steering-ops-diagnostics",
    criterion: "Service Role + Diagnostics + finance.manage",
    area: "service_role_diagnostics",
    codeOrDocPaths: ["src/app/(main)/dashboard/settings/finance/steering-ops/page.tsx"],
    localEvidenceSummary:
      "hasPermission(finance.manage); createServiceRoleClient; loadFinanceSteeringOpsDiagnostics; catch → diagnostics null.",
    remoteEvidenceSummary: "Service Role in Deploy-Env muss remote verifiziert werden.",
    status: "teilweise nachgewiesen",
    risk: "hoch",
    blocking: true,
    nextAction: "G2 RELEASE_READINESS_REMOTE — Prod-Env-Review.",
  },
  {
    id: "a12d-readiness",
    criterion: "Tri-State A12d vs. Remote-Kriterien",
    area: "tri_state_a12d",
    codeOrDocPaths: [
      "src/lib/finance/finance-steering-a12d-release-readiness.ts",
      "docs/finance/FINANCE_STEERING_RELEASE_READINESS_REMOTE.md",
    ],
    localEvidenceSummary:
      "assessFinanceSteeringA12dReleaseReadiness: blocked ohne serviceRole/diagnostics; conditional_ready ohne vollständigen Email-Stack; go_live_ready wenn alle Args true.",
    remoteEvidenceSummary:
      "RELEASE_READINESS_REMOTE §1: UI ersetzt nicht Remote-Migrationsliste/Cron/Mail-Nachweis.",
    status: "teilweise nachgewiesen",
    risk: "mittel",
    blocking: false,
    nextAction: "UI-Tri-State mit manuell befüllter Remote-Checkliste G1–G4 abgleichen.",
  },
  {
    id: "push-stub",
    criterion: "Push stub vs. Mail Go-Live",
    area: "push_abgrenzung",
    codeOrDocPaths: [
      "docs/finance/FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md",
      "src/lib/finance/finance-steering-a11a-external-delivery.ts",
    ],
    localEvidenceSummary:
      "ALIGNMENT §3/§5: Push nicht Pflichtkanal; a11a tallies push stub/sent; A12D_OUTBOX_WORKER_LAST_ERRORS enthält push_*.",
    remoteEvidenceSummary: "—",
    status: "bewusst ausgeschlossen",
    risk: "niedrig",
    blocking: false,
    nextAction: "In Release-Notes explizit halten.",
  },
];
