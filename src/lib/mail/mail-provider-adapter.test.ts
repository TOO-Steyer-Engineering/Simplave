import { describe, it, expect } from "vitest";
import {
  mapProviderErrorToCanonical,
  providerResponseToOutcome,
  buildSendRequestFromRecord,
  MockMailProvider,
  type MailProviderResponse,
} from "./mail-provider-adapter";
import type { MailExecutionRecord } from "./mail-execution";

function makeRecord(overrides: Partial<MailExecutionRecord> = {}): MailExecutionRecord {
  return {
    id: "exec-001", documentType: "invoice", documentId: "inv-001", revisionNumber: 1,
    recipientEmail: "test@example.com", senderName: "ERP GmbH", replyTo: "info@erp.com",
    bcc: "log@erp.com", subject: "Rechnung RE-2026-001", status: "queued",
    provider: null, providerMessageId: null, attemptCount: 0, lastAttemptAt: null,
    lastErrorCode: null, lastErrorMessage: null, queuedAt: "2026-03-09T10:00:00Z",
    sentAt: null, createdAt: "2026-03-09T09:00:00Z", ...overrides,
  };
}

describe("mapProviderErrorToCanonical", () => {
  it("maps rate_limit to RATE_LIMITED", () => {
    expect(mapProviderErrorToCanonical("rate_limit")).toBe("RATE_LIMITED");
  });
  it("maps timeout to TIMEOUT", () => {
    expect(mapProviderErrorToCanonical("timeout")).toBe("TIMEOUT");
  });
  it("maps invalid_email to INVALID_RECIPIENT", () => {
    expect(mapProviderErrorToCanonical("invalid_email")).toBe("INVALID_RECIPIENT");
  });
  it("maps authentication_error to AUTH_ERROR", () => {
    expect(mapProviderErrorToCanonical("authentication_error")).toBe("AUTH_ERROR");
  });
  it("maps HTTP 429 to RATE_LIMITED", () => {
    expect(mapProviderErrorToCanonical("429")).toBe("RATE_LIMITED");
  });
  it("maps HTTP 503 to TEMPORARY_UNAVAILABLE", () => {
    expect(mapProviderErrorToCanonical("503")).toBe("TEMPORARY_UNAVAILABLE");
  });
  it("maps unknown code to PROVIDER_ prefix", () => {
    expect(mapProviderErrorToCanonical("weird_error")).toBe("PROVIDER_WEIRD_ERROR");
  });
  it("returns null for null input", () => {
    expect(mapProviderErrorToCanonical(null)).toBeNull();
  });
});

describe("providerResponseToOutcome", () => {
  it("maps success response to sent outcome", () => {
    const response: MailProviderResponse = {
      success: true, providerMessageId: "msg-123",
      providerErrorCode: null, providerErrorMessage: null, rawResponse: {},
    };
    const outcome = providerResponseToOutcome(response);
    expect(outcome.success).toBe(true);
    expect(outcome.status).toBe("sent");
    expect(outcome.providerMessageId).toBe("msg-123");
    expect(outcome.isRetryable).toBe(false);
  });

  it("maps transient failure to retryable", () => {
    const response: MailProviderResponse = {
      success: false, providerMessageId: null,
      providerErrorCode: "rate_limit", providerErrorMessage: "Too many requests", rawResponse: {},
    };
    const outcome = providerResponseToOutcome(response);
    expect(outcome.success).toBe(false);
    expect(outcome.status).toBe("retryable");
    expect(outcome.errorCode).toBe("RATE_LIMITED");
    expect(outcome.isRetryable).toBe(true);
  });

  it("maps permanent failure to permanent_failure", () => {
    const response: MailProviderResponse = {
      success: false, providerMessageId: null,
      providerErrorCode: "invalid_email", providerErrorMessage: "Mailbox not found", rawResponse: {},
    };
    const outcome = providerResponseToOutcome(response);
    expect(outcome.success).toBe(false);
    expect(outcome.status).toBe("permanent_failure");
    expect(outcome.errorCode).toBe("INVALID_RECIPIENT");
    expect(outcome.isRetryable).toBe(false);
  });
});

describe("buildSendRequestFromRecord", () => {
  it("builds request with sender name", () => {
    const req = buildSendRequestFromRecord(makeRecord(), "noreply@erp.com", "<p>Hi</p>", "Hi");
    expect(req.to).toBe("test@example.com");
    expect(req.from).toBe("ERP GmbH <noreply@erp.com>");
    expect(req.replyTo).toBe("info@erp.com");
    expect(req.bcc).toBe("log@erp.com");
    expect(req.subject).toBe("Rechnung RE-2026-001");
    expect(req.metadata.documentType).toBe("invoice");
  });

  it("builds request without sender name", () => {
    const req = buildSendRequestFromRecord(makeRecord({ senderName: null }), "noreply@erp.com", "<p>Hi</p>", null);
    expect(req.from).toBe("noreply@erp.com");
  });
});

describe("MockMailProvider", () => {
  it("succeeds by default", async () => {
    const provider = new MockMailProvider();
    const response = await provider.send({
      to: "test@example.com", from: "noreply@erp.com", replyTo: null, bcc: null,
      subject: "Test", bodyHtml: "<p>Test</p>", bodyText: null, attachments: [], metadata: {},
    });
    expect(response.success).toBe(true);
    expect(response.providerMessageId).toBeTruthy();
  });

  it("fails when configured to fail", async () => {
    const provider = new MockMailProvider({ shouldFail: true, failureCode: "rate_limit" });
    const response = await provider.send({
      to: "test@example.com", from: "noreply@erp.com", replyTo: null, bcc: null,
      subject: "Test", bodyHtml: "<p>Test</p>", bodyText: null, attachments: [], metadata: {},
    });
    expect(response.success).toBe(false);
    expect(response.providerErrorCode).toBe("rate_limit");
  });

  it("validates config", () => {
    const provider = new MockMailProvider();
    expect(provider.validateConfig().valid).toBe(true);
  });
});
