import { describe, it, expect, vi } from "vitest";
import {
  providerResponseToOutcome,
  mapProviderErrorToCanonical,
  type MailProviderResponse,
} from "./mail-provider-adapter";

describe("Resend provider error mapping via canonical layer", () => {
  it("maps rate_limit to RATE_LIMITED (retryable)", () => {
    const response: MailProviderResponse = {
      success: false,
      providerMessageId: null,
      providerErrorCode: "rate_limit",
      providerErrorMessage: "Rate limit exceeded",
      rawResponse: { statusCode: 429 },
    };
    const outcome = providerResponseToOutcome(response);
    expect(outcome.success).toBe(false);
    expect(outcome.status).toBe("retryable");
    expect(outcome.errorCode).toBe("RATE_LIMITED");
    expect(outcome.isRetryable).toBe(true);
  });

  it("maps server_error to TEMPORARY_UNAVAILABLE (retryable)", () => {
    const response: MailProviderResponse = {
      success: false,
      providerMessageId: null,
      providerErrorCode: "server_error",
      providerErrorMessage: "Internal server error",
      rawResponse: { statusCode: 500 },
    };
    const outcome = providerResponseToOutcome(response);
    expect(outcome.isRetryable).toBe(true);
    expect(outcome.errorCode).toBe("TEMPORARY_UNAVAILABLE");
  });

  it("maps invalid_email to INVALID_RECIPIENT (permanent)", () => {
    const response: MailProviderResponse = {
      success: false,
      providerMessageId: null,
      providerErrorCode: "invalid_email",
      providerErrorMessage: "Invalid email address",
      rawResponse: {},
    };
    const outcome = providerResponseToOutcome(response);
    expect(outcome.isRetryable).toBe(false);
    expect(outcome.status).toBe("permanent_failure");
    expect(outcome.errorCode).toBe("INVALID_RECIPIENT");
  });

  it("maps authentication_error to AUTH_ERROR (permanent)", () => {
    const response: MailProviderResponse = {
      success: false,
      providerMessageId: null,
      providerErrorCode: "authentication_error",
      providerErrorMessage: "Invalid API key",
      rawResponse: {},
    };
    const outcome = providerResponseToOutcome(response);
    expect(outcome.isRetryable).toBe(false);
    expect(outcome.errorCode).toBe("AUTH_ERROR");
  });

  it("maps domain_not_verified to CONFIG_ERROR (permanent)", () => {
    const response: MailProviderResponse = {
      success: false,
      providerMessageId: null,
      providerErrorCode: "domain_not_verified",
      providerErrorMessage: "Domain not verified",
      rawResponse: {},
    };
    const outcome = providerResponseToOutcome(response);
    expect(outcome.isRetryable).toBe(false);
    expect(outcome.errorCode).toBe("CONFIG_ERROR");
  });

  it("maps HTTP 422 to INVALID_REQUEST (permanent)", () => {
    const response: MailProviderResponse = {
      success: false,
      providerMessageId: null,
      providerErrorCode: "422",
      providerErrorMessage: "Validation error",
      rawResponse: {},
    };
    const outcome = providerResponseToOutcome(response);
    expect(outcome.isRetryable).toBe(false);
    expect(outcome.errorCode).toBe("INVALID_REQUEST");
  });

  it("maps success response correctly", () => {
    const response: MailProviderResponse = {
      success: true,
      providerMessageId: "re_abc123",
      providerErrorCode: null,
      providerErrorMessage: null,
      rawResponse: { id: "re_abc123" },
    };
    const outcome = providerResponseToOutcome(response);
    expect(outcome.success).toBe(true);
    expect(outcome.status).toBe("sent");
    expect(outcome.providerMessageId).toBe("re_abc123");
  });

  it("maps unknown error to PROVIDER_ prefix (permanent)", () => {
    const response: MailProviderResponse = {
      success: false,
      providerMessageId: null,
      providerErrorCode: "some_weird_resend_error",
      providerErrorMessage: "Unknown",
      rawResponse: {},
    };
    const outcome = providerResponseToOutcome(response);
    expect(outcome.isRetryable).toBe(false);
    expect(outcome.errorCode).toBe("PROVIDER_SOME_WEIRD_RESEND_ERROR");
  });
});

describe("Canonical error mapping completeness for Resend codes", () => {
  const resendErrors = [
    ["rate_limit", "RATE_LIMITED", true],
    ["timeout", "TIMEOUT", true],
    ["connection_error", "NETWORK_ERROR", true],
    ["server_error", "TEMPORARY_UNAVAILABLE", true],
    ["invalid_email", "INVALID_RECIPIENT", false],
    ["authentication_error", "AUTH_ERROR", false],
    ["invalid_api_key", "AUTH_ERROR", false],
    ["domain_not_verified", "CONFIG_ERROR", false],
    ["bounce", "INVALID_RECIPIENT", false],
    ["spam_complaint", "RECIPIENT_REJECTED", false],
  ] as const;

  for (const [providerCode, expectedCanonical, expectedRetryable] of resendErrors) {
    it(`${providerCode} → ${expectedCanonical} (retryable: ${expectedRetryable})`, () => {
      const canonical = mapProviderErrorToCanonical(providerCode);
      expect(canonical).toBe(expectedCanonical);
    });
  }
});
