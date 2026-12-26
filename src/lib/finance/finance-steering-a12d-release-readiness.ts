/**
 * A12d — triage of Finance steering ops / external-email go-live signals shown on steering-ops.
 * In-app A9–A11b remain usable when level is conditional; full immediate email needs email stack OK.
 */

export type FinanceSteeringA12dReleaseLevel = "blocked" | "conditional_ready" | "go_live_ready";

export type FinanceSteeringA12dReleaseReadiness = {
  readonly level: FinanceSteeringA12dReleaseLevel;
};

export function assessFinanceSteeringA12dReleaseReadiness(args: {
  readonly serviceRoleAvailable: boolean;
  readonly diagnosticsLoaded: boolean;
  readonly mailFromConfigured: boolean;
  readonly resendConfigValid: boolean;
  readonly tenantExternalEmailAllowed: boolean;
}): FinanceSteeringA12dReleaseReadiness {
  if (!args.serviceRoleAvailable || !args.diagnosticsLoaded) {
    return { level: "blocked" };
  }
  const emailStackOk =
    args.mailFromConfigured && args.resendConfigValid && args.tenantExternalEmailAllowed;
  if (!emailStackOk) {
    return { level: "conditional_ready" };
  }
  return { level: "go_live_ready" };
}

/** Documented `last_error` values for outbox worker stub/failure paths (keep aligned with a11a-external-delivery). */
export const FINANCE_STEERING_A12D_OUTBOX_WORKER_LAST_ERRORS = [
  "unknown_outbox_channel",
  "invalid_outbox_payload",
  "push_provider_not_configured",
  "push_delivery_stub_a12c",
  "mail_provider_not_configured",
  "missing_ERP_FINANCE_STEERING_MAIL_FROM",
  "missing_profile_email",
] as const;

export type FinanceSteeringA12dOutboxWorkerLastError =
  (typeof FINANCE_STEERING_A12D_OUTBOX_WORKER_LAST_ERRORS)[number];
