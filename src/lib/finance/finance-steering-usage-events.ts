/**
 * A8 — Usage and observability event model (documentation + typed kinds).
 *
 * Captured persistently (server / Actions):
 * - Org preset apply → `finance_steering_org_presets.usage_*`
 * - Personal saved view apply → `finance_steering_saved_views.usage_*`
 * - Tenant rollups (`finance_steering_usage_rollups`): dashboard handoff opens, session resume/forget, starter preset applies
 *
 * Intentionally not duplicated as raw event streams: aggregates only, datensparsam.
 * Does not replace URL/query truth — observation and governance support only.
 */

/** Rollup counters incremented server-side (tenant-scoped). */
export const FINANCE_STEERING_USAGE_ROLLUP_KIND = {
  DASHBOARD_HANDOFF_OPEN: "dashboard_handoff_open",
  SESSION_RESUME: "session_resume",
  SESSION_FORGET: "session_forget",
  STARTER_PRESET_APPLY: "starter_preset_apply",
} as const;

export type FinanceSteeringUsageRollupKind =
  (typeof FINANCE_STEERING_USAGE_ROLLUP_KIND)[keyof typeof FINANCE_STEERING_USAGE_ROLLUP_KIND];
