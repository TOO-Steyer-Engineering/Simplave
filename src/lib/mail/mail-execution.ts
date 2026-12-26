/**
 * D35: Mail Execution Layer
 * Models the execution lifecycle for document mail sending.
 * Preserves D21/D25 boundary: delivery context = preparation, this = execution.
 * Client-safe: no server imports, pure types and functions.
 */

export type MailExecutionStatus =
  | "draft_ready"
  | "queued"
  | "sending"
  | "sent"
  | "failed"
  | "retryable"
  | "cancelled"
  | "permanent_failure";

export type MailExecutionRecord = {
  id: string;
  documentType: string;
  documentId: string;
  revisionNumber: number;
  recipientEmail: string;
  senderName: string | null;
  replyTo: string | null;
  bcc: string | null;
  subject: string;
  status: MailExecutionStatus;
  provider: string | null;
  providerMessageId: string | null;
  attemptCount: number;
  lastAttemptAt: string | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  queuedAt: string | null;
  sentAt: string | null;
  createdAt: string;
};

export type MailExecutionOutcome = {
  success: boolean;
  status: MailExecutionStatus;
  errorCode: string | null;
  errorMessage: string | null;
  providerMessageId: string | null;
  isRetryable: boolean;
};

const TERMINAL_STATUSES = new Set<MailExecutionStatus>([
  "sent", "cancelled", "permanent_failure",
]);

const RETRYABLE_ERROR_CODES = new Set([
  "NETWORK_ERROR", "TIMEOUT", "RATE_LIMITED", "TEMPORARY_UNAVAILABLE",
]);

const MAX_RETRY_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 5000;
const MAX_BACKOFF_MS = 300000;

export function computeRetryBackoffMs(attemptCount: number): number {
  const backoff = BASE_BACKOFF_MS * Math.pow(2, attemptCount);
  return Math.min(backoff, MAX_BACKOFF_MS);
}

export function isRetryDue(record: MailExecutionRecord): boolean {
  if (!canRetry(record)) return false;
  if (!record.lastAttemptAt) return true;
  const backoff = computeRetryBackoffMs(record.attemptCount);
  const nextRetryAt = new Date(record.lastAttemptAt).getTime() + backoff;
  return Date.now() >= nextRetryAt;
}

export function isTerminalStatus(status: MailExecutionStatus): boolean {
  return TERMINAL_STATUSES.has(status);
}

export function canRetry(record: MailExecutionRecord): boolean {
  if (record.status !== "failed" && record.status !== "retryable") return false;
  if (record.attemptCount >= MAX_RETRY_ATTEMPTS) return false;
  return true;
}

export function canResend(record: MailExecutionRecord): boolean {
  return record.status === "failed" || record.status === "permanent_failure";
}

export function canCancel(record: MailExecutionRecord): boolean {
  return record.status === "queued" || record.status === "draft_ready";
}

export function classifyError(errorCode: string | null): "transient" | "permanent" | "unknown" {
  if (!errorCode) return "unknown";
  if (RETRYABLE_ERROR_CODES.has(errorCode)) return "transient";
  return "permanent";
}

export function computeNextStatus(
  currentStatus: MailExecutionStatus,
  outcome: MailExecutionOutcome
): MailExecutionStatus {
  if (outcome.success) return "sent";

  const errorClass = classifyError(outcome.errorCode);
  if (errorClass === "transient" && outcome.isRetryable) return "retryable";
  return "permanent_failure";
}

export type MailExecutionDecision = {
  canQueue: boolean;
  canSend: boolean;
  canRetry: boolean;
  canResend: boolean;
  canCancel: boolean;
  isTerminal: boolean;
  blockerReasons: string[];
};

export function getMailExecutionDecision(record: MailExecutionRecord): MailExecutionDecision {
  const blockerReasons: string[] = [];

  if (!record.recipientEmail) {
    blockerReasons.push("company.mailExecution.blockers.noRecipient");
  }
  if (!record.subject) {
    blockerReasons.push("company.mailExecution.blockers.noSubject");
  }

  return {
    canQueue: record.status === "draft_ready" && blockerReasons.length === 0,
    canSend: record.status === "queued",
    canRetry: canRetry(record),
    canResend: canResend(record),
    canCancel: canCancel(record),
    isTerminal: isTerminalStatus(record.status),
    blockerReasons,
  };
}

export function summarizeMailExecution(record: MailExecutionRecord): string {
  const parts: string[] = [
    `Status: ${record.status}`,
    `Attempts: ${record.attemptCount}`,
  ];
  if (record.lastAttemptAt) parts.push(`Last attempt: ${record.lastAttemptAt}`);
  if (record.lastErrorMessage) parts.push(`Error: ${record.lastErrorMessage}`);
  if (record.providerMessageId) parts.push(`Provider ID: ${record.providerMessageId}`);
  if (record.sentAt) parts.push(`Sent: ${record.sentAt}`);
  return parts.join(" | ");
}
