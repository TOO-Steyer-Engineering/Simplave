/**
 * D49: Mail Provider Adapter Layer
 * Defines the provider-neutral adapter boundary between
 * Mail Execution (D35) and actual mail provider APIs.
 *
 * Boundary: Handoff -> Execution Decision -> Provider Adapter -> Status Feedback
 *
 * Provider-specific code is isolated behind MailProviderAdapter.
 * Internal execution status is always expressed as MailExecutionOutcome.
 */

import type { MailExecutionOutcome, MailExecutionRecord } from "./mail-execution";

export type MailProviderType =
  | "smtp"
  | "resend"
  | "sendgrid"
  | "ses"
  | "mailto"
  | "mock"
  | "mailservice";

export type MailProviderSendRequest = {
  to: string;
  from: string;
  replyTo: string | null;
  bcc: string | null;
  subject: string;
  bodyHtml: string;
  bodyText: string | null;
  attachments: MailProviderAttachment[];
  metadata: Record<string, string>;
};

export type MailProviderAttachment = {
  filename: string;
  contentType: string;
  content: string;
};

export type MailProviderResponse = {
  success: boolean;
  providerMessageId: string | null;
  providerErrorCode: string | null;
  providerErrorMessage: string | null;
  rawResponse: unknown;
};

export type MailProviderConfig = {
  type: MailProviderType;
  apiKey: string | null;
  endpoint: string | null;
  fromDefault: string | null;
  enabled: boolean;
};

export interface MailProviderAdapter {
  readonly type: MailProviderType;
  send(request: MailProviderSendRequest): Promise<MailProviderResponse>;
  validateConfig(): MailProviderConfigValidation;
}

export type MailProviderConfigValidation = {
  valid: boolean;
  issues: string[];
};

const PROVIDER_ERROR_MAP: Record<string, string> = {
  // Transient
  "rate_limit": "RATE_LIMITED",
  "timeout": "TIMEOUT",
  "connection_error": "NETWORK_ERROR",
  "temporary_failure": "TEMPORARY_UNAVAILABLE",
  "server_error": "TEMPORARY_UNAVAILABLE",
  "429": "RATE_LIMITED",
  "502": "TEMPORARY_UNAVAILABLE",
  "503": "TEMPORARY_UNAVAILABLE",
  "504": "TIMEOUT",
  // Permanent
  "invalid_email": "INVALID_RECIPIENT",
  "invalid_recipient": "INVALID_RECIPIENT",
  "authentication_error": "AUTH_ERROR",
  "forbidden": "AUTH_ERROR",
  "invalid_api_key": "AUTH_ERROR",
  "domain_not_verified": "CONFIG_ERROR",
  "mailbox_not_found": "INVALID_RECIPIENT",
  "bounce": "INVALID_RECIPIENT",
  "spam_complaint": "RECIPIENT_REJECTED",
  "unsubscribed": "RECIPIENT_REJECTED",
  "401": "AUTH_ERROR",
  "403": "AUTH_ERROR",
  "422": "INVALID_REQUEST",
};

export function mapProviderErrorToCanonical(providerErrorCode: string | null): string | null {
  if (!providerErrorCode) return null;
  const normalized = providerErrorCode.toLowerCase().replace(/[\s-]/g, "_");
  return PROVIDER_ERROR_MAP[normalized] ?? `PROVIDER_${providerErrorCode.toUpperCase()}`;
}

export function providerResponseToOutcome(response: MailProviderResponse): MailExecutionOutcome {
  if (response.success) {
    return {
      success: true,
      status: "sent",
      errorCode: null,
      errorMessage: null,
      providerMessageId: response.providerMessageId,
      isRetryable: false,
    };
  }

  const canonicalError = mapProviderErrorToCanonical(response.providerErrorCode);
  const isRetryable = isRetryableCanonicalError(canonicalError);

  return {
    success: false,
    status: isRetryable ? "retryable" : "permanent_failure",
    errorCode: canonicalError,
    errorMessage: response.providerErrorMessage,
    providerMessageId: null,
    isRetryable,
  };
}

const RETRYABLE_CANONICAL_ERRORS = new Set([
  "RATE_LIMITED", "TIMEOUT", "NETWORK_ERROR", "TEMPORARY_UNAVAILABLE",
]);

function isRetryableCanonicalError(code: string | null): boolean {
  if (!code) return false;
  return RETRYABLE_CANONICAL_ERRORS.has(code);
}

export function buildSendRequestFromRecord(
  record: MailExecutionRecord,
  fromAddress: string,
  bodyHtml: string,
  bodyText: string | null
): MailProviderSendRequest {
  return {
    to: record.recipientEmail,
    from: record.senderName ? `${record.senderName} <${fromAddress}>` : fromAddress,
    replyTo: record.replyTo,
    bcc: record.bcc,
    subject: record.subject,
    bodyHtml,
    bodyText,
    attachments: [],
    metadata: {
      documentType: record.documentType,
      documentId: record.documentId,
      executionId: record.id,
    },
  };
}

/**
 * Mock provider for testing and smoke checks.
 * Always succeeds unless configured to fail.
 */
export class MockMailProvider implements MailProviderAdapter {
  readonly type: MailProviderType = "mock";
  private shouldFail: boolean;
  private failureCode: string;

  constructor(options?: { shouldFail?: boolean; failureCode?: string }) {
    this.shouldFail = options?.shouldFail ?? false;
    this.failureCode = options?.failureCode ?? "mock_error";
  }

  async send(request: MailProviderSendRequest): Promise<MailProviderResponse> {
    if (this.shouldFail) {
      return {
        success: false,
        providerMessageId: null,
        providerErrorCode: this.failureCode,
        providerErrorMessage: `Mock failure: ${this.failureCode}`,
        rawResponse: { mock: true, request: { to: request.to, subject: request.subject } },
      };
    }
    return {
      success: true,
      providerMessageId: `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      providerErrorCode: null,
      providerErrorMessage: null,
      rawResponse: { mock: true, request: { to: request.to, subject: request.subject } },
    };
  }

  validateConfig(): MailProviderConfigValidation {
    return { valid: true, issues: [] };
  }
}
