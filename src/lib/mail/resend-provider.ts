/**
 * P1: Resend Mail Provider
 * Productive provider adapter implementing MailProviderAdapter for Resend.
 * Server-only: uses RESEND_API_KEY from environment.
 *
 * Error mapping follows D49 canonical error classification.
 */

import { Resend } from "resend";
import type {
  MailProviderAdapter,
  MailProviderSendRequest,
  MailProviderResponse,
  MailProviderConfigValidation,
  MailProviderType,
} from "./mail-provider-adapter";

const RESEND_ERROR_MAP: Record<string, string> = {
  missing_api_key: "authentication_error",
  invalid_api_key: "invalid_api_key",
  api_key_invalid: "invalid_api_key",
  not_found: "invalid_email",
  validation_error: "422",
  rate_limit_exceeded: "rate_limit",
  internal_server_error: "server_error",
  restricted_api_key: "forbidden",
  missing_required_field: "422",
  invalid_from_address: "domain_not_verified",
  invalid_to_address: "invalid_email",
};

function mapResendError(error: unknown): { code: string; message: string } {
  if (error && typeof error === "object") {
    const err = error as Record<string, unknown>;
    const name = typeof err.name === "string" ? err.name.toLowerCase() : "";
    const message = typeof err.message === "string" ? err.message : String(error);
    const statusCode = typeof err.statusCode === "number" ? err.statusCode : null;

    if (statusCode === 429 || name.includes("rate_limit")) {
      return { code: "rate_limit", message };
    }
    if (statusCode === 401 || statusCode === 403) {
      return { code: String(statusCode), message };
    }
    if (statusCode === 422) {
      return { code: "422", message };
    }
    if (statusCode && statusCode >= 500) {
      return { code: "server_error", message };
    }

    const mapped = RESEND_ERROR_MAP[name];
    if (mapped) return { code: mapped, message };

    return { code: name || "unknown_error", message };
  }
  return { code: "unknown_error", message: String(error) };
}

export class ResendMailProvider implements MailProviderAdapter {
  readonly type: MailProviderType = "resend";
  private client: Resend | null = null;
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey ?? process.env.RESEND_API_KEY ?? "";
  }

  /** Das SDK wirft ohne API-Key schon im Konstruktor; erst beim Senden anlegen (nach validateConfig). */
  private getClient(): Resend {
    this.client ??= new Resend(this.apiKey);
    return this.client;
  }

  async send(request: MailProviderSendRequest): Promise<MailProviderResponse> {
    const configCheck = this.validateConfig();
    if (!configCheck.valid) {
      return {
        success: false,
        providerMessageId: null,
        providerErrorCode: "authentication_error",
        providerErrorMessage: configCheck.issues.join("; "),
        rawResponse: null,
      };
    }

    try {
      const { data, error } = await this.getClient().emails.send({
        from: request.from,
        to: [request.to],
        subject: request.subject,
        html: request.bodyHtml,
        text: request.bodyText ?? undefined,
        replyTo: request.replyTo ?? undefined,
        bcc: request.bcc ? [request.bcc] : undefined,
        headers: {
          "X-ERP-Document-Type": request.metadata.documentType ?? "",
          "X-ERP-Document-ID": request.metadata.documentId ?? "",
          "X-ERP-Execution-ID": request.metadata.executionId ?? "",
        },
      });

      if (error) {
        const mapped = mapResendError(error);
        return {
          success: false,
          providerMessageId: null,
          providerErrorCode: mapped.code,
          providerErrorMessage: mapped.message,
          rawResponse: error,
        };
      }

      return {
        success: true,
        providerMessageId: data?.id ?? null,
        providerErrorCode: null,
        providerErrorMessage: null,
        rawResponse: data,
      };
    } catch (err) {
      const mapped = mapResendError(err);
      return {
        success: false,
        providerMessageId: null,
        providerErrorCode: mapped.code,
        providerErrorMessage: mapped.message,
        rawResponse: err instanceof Error ? { name: err.name, message: err.message } : err,
      };
    }
  }

  validateConfig(): MailProviderConfigValidation {
    const issues: string[] = [];
    if (!this.apiKey) {
      issues.push("RESEND_API_KEY is not set");
    }
    if (this.apiKey && this.apiKey.length < 10) {
      issues.push("RESEND_API_KEY appears invalid (too short)");
    }
    return { valid: issues.length === 0, issues };
  }
}
