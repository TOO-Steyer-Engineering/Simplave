import { describe, it, expect } from "vitest";
import {
  isTerminalStatus,
  canRetry,
  canResend,
  canCancel,
  classifyError,
  computeNextStatus,
  getMailExecutionDecision,
  summarizeMailExecution,
  computeRetryBackoffMs,
  isRetryDue,
  type MailExecutionRecord,
  type MailExecutionOutcome,
} from "./mail-execution";

function makeRecord(overrides: Partial<MailExecutionRecord> = {}): MailExecutionRecord {
  return {
    id: "exec-001",
    documentType: "invoice",
    documentId: "inv-001",
    revisionNumber: 1,
    recipientEmail: "kunde@example.com",
    senderName: "ERP GmbH",
    replyTo: "info@erp.com",
    bcc: "log@erp.com",
    subject: "Rechnung RE-2026-001",
    status: "queued",
    provider: null,
    providerMessageId: null,
    attemptCount: 0,
    lastAttemptAt: null,
    lastErrorCode: null,
    lastErrorMessage: null,
    queuedAt: "2026-03-08T10:00:00Z",
    sentAt: null,
    createdAt: "2026-03-08T09:00:00Z",
    ...overrides,
  };
}

describe("isTerminalStatus", () => {
  it("marks sent as terminal", () => expect(isTerminalStatus("sent")).toBe(true));
  it("marks cancelled as terminal", () => expect(isTerminalStatus("cancelled")).toBe(true));
  it("marks permanent_failure as terminal", () => expect(isTerminalStatus("permanent_failure")).toBe(true));
  it("marks queued as non-terminal", () => expect(isTerminalStatus("queued")).toBe(false));
  it("marks failed as non-terminal", () => expect(isTerminalStatus("failed")).toBe(false));
});

describe("canRetry", () => {
  it("allows retry for failed with low attempts", () => {
    expect(canRetry(makeRecord({ status: "failed", attemptCount: 1 }))).toBe(true);
  });
  it("blocks retry after max attempts", () => {
    expect(canRetry(makeRecord({ status: "failed", attemptCount: 3 }))).toBe(false);
  });
  it("blocks retry for sent", () => {
    expect(canRetry(makeRecord({ status: "sent" }))).toBe(false);
  });
});

describe("canResend", () => {
  it("allows resend from failed", () => expect(canResend(makeRecord({ status: "failed" }))).toBe(true));
  it("allows resend from permanent_failure", () => expect(canResend(makeRecord({ status: "permanent_failure" }))).toBe(true));
  it("blocks resend from sent", () => expect(canResend(makeRecord({ status: "sent" }))).toBe(false));
});

describe("canCancel", () => {
  it("allows cancel from queued", () => expect(canCancel(makeRecord({ status: "queued" }))).toBe(true));
  it("allows cancel from draft_ready", () => expect(canCancel(makeRecord({ status: "draft_ready" }))).toBe(true));
  it("blocks cancel from sending", () => expect(canCancel(makeRecord({ status: "sending" }))).toBe(false));
});

describe("classifyError", () => {
  it("classifies NETWORK_ERROR as transient", () => expect(classifyError("NETWORK_ERROR")).toBe("transient"));
  it("classifies TIMEOUT as transient", () => expect(classifyError("TIMEOUT")).toBe("transient"));
  it("classifies INVALID_RECIPIENT as permanent", () => expect(classifyError("INVALID_RECIPIENT")).toBe("permanent"));
  it("classifies null as unknown", () => expect(classifyError(null)).toBe("unknown"));
});

describe("computeNextStatus", () => {
  it("returns sent on success", () => {
    const outcome: MailExecutionOutcome = { success: true, status: "sent", errorCode: null, errorMessage: null, providerMessageId: "msg-1", isRetryable: false };
    expect(computeNextStatus("sending", outcome)).toBe("sent");
  });
  it("returns retryable on transient failure", () => {
    const outcome: MailExecutionOutcome = { success: false, status: "failed", errorCode: "NETWORK_ERROR", errorMessage: "Connection timeout", providerMessageId: null, isRetryable: true };
    expect(computeNextStatus("sending", outcome)).toBe("retryable");
  });
  it("returns permanent_failure on permanent error", () => {
    const outcome: MailExecutionOutcome = { success: false, status: "failed", errorCode: "INVALID_RECIPIENT", errorMessage: "Mailbox not found", providerMessageId: null, isRetryable: false };
    expect(computeNextStatus("sending", outcome)).toBe("permanent_failure");
  });
});

describe("getMailExecutionDecision", () => {
  it("allows queue from draft_ready", () => {
    const d = getMailExecutionDecision(makeRecord({ status: "draft_ready" }));
    expect(d.canQueue).toBe(true);
  });
  it("blocks queue when no recipient", () => {
    const d = getMailExecutionDecision(makeRecord({ status: "draft_ready", recipientEmail: "" }));
    expect(d.canQueue).toBe(false);
  });
  it("allows send from queued", () => {
    const d = getMailExecutionDecision(makeRecord({ status: "queued" }));
    expect(d.canSend).toBe(true);
  });
});

describe("summarizeMailExecution", () => {
  it("includes status and attempts", () => {
    const s = summarizeMailExecution(makeRecord());
    expect(s).toContain("Status: queued");
    expect(s).toContain("Attempts: 0");
  });
  it("includes error message when present", () => {
    const s = summarizeMailExecution(makeRecord({ lastErrorMessage: "Connection refused" }));
    expect(s).toContain("Connection refused");
  });
});

describe("computeRetryBackoffMs", () => {
  it("returns base backoff for attempt 0", () => {
    expect(computeRetryBackoffMs(0)).toBe(5000);
  });
  it("doubles backoff for each attempt", () => {
    expect(computeRetryBackoffMs(1)).toBe(10000);
    expect(computeRetryBackoffMs(2)).toBe(20000);
  });
  it("caps at MAX_BACKOFF_MS", () => {
    expect(computeRetryBackoffMs(10)).toBe(300000);
  });
});

describe("isRetryDue", () => {
  it("returns true if no last attempt", () => {
    expect(isRetryDue(makeRecord({ status: "retryable", attemptCount: 1, lastAttemptAt: null }))).toBe(true);
  });
  it("returns false if not retryable status", () => {
    expect(isRetryDue(makeRecord({ status: "sent" }))).toBe(false);
  });
  it("returns false if too many attempts", () => {
    expect(isRetryDue(makeRecord({ status: "retryable", attemptCount: 3 }))).toBe(false);
  });
  it("returns true if backoff has passed", () => {
    const past = new Date(Date.now() - 60000).toISOString();
    expect(isRetryDue(makeRecord({ status: "retryable", attemptCount: 1, lastAttemptAt: past }))).toBe(true);
  });
  it("returns false if backoff has not passed", () => {
    const recent = new Date(Date.now() - 1000).toISOString();
    expect(isRetryDue(makeRecord({ status: "retryable", attemptCount: 1, lastAttemptAt: recent }))).toBe(false);
  });
});
