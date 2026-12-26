/**
 * A12a — Pure retry/terminal classification for Finance steering email outbox (no DB side effects).
 */

export const FINANCE_STEERING_OUTBOX_MAX_ATTEMPTS = 8;

const RETRY_DELAY_MINUTES: readonly number[] = [1, 2, 5, 15, 30, 60, 60, 60];

const TERMINAL_PROVIDER_CODES = new Set<string>([
  "missing_profile_email",
  "mail_provider_not_configured",
  "missing_ERP_FINANCE_STEERING_MAIL_FROM",
  "invalid_email",
  "422",
  "domain_not_verified",
  "forbidden",
  "invalid_api_key",
  "401",
  "403",
]);

export function financeSteeringOutboxIsTerminalProviderError(code: string): boolean {
  return TERMINAL_PROVIDER_CODES.has(code);
}

/** `attemptCountAfterIncrement` is the new `attempt_count` stored after a failed send attempt. */
export function financeSteeringOutboxNextRetryIsoUtc(args: {
  attemptCountAfterIncrement: number;
  nowMs: number;
}): string {
  const idx = Math.min(
    Math.max(args.attemptCountAfterIncrement - 1, 0),
    RETRY_DELAY_MINUTES.length - 1
  );
  const addMin = RETRY_DELAY_MINUTES[idx] ?? 60;
  return new Date(args.nowMs + addMin * 60_000).toISOString();
}
