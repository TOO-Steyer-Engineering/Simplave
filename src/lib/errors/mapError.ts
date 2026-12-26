import type { ErrorCode } from "./codes";
import { isErrorCode } from "./codes";

export const ERROR_CODE_TO_I18N_KEY: Record<ErrorCode, string> = {
  UNAUTHENTICATED: "errors.codes.UNAUTHENTICATED",
  TENANT_NOT_SET: "errors.codes.TENANT_NOT_SET",
  MISSING_FIELDS: "errors.codes.MISSING_FIELDS",
  INVALID_ROLE: "errors.codes.INVALID_ROLE",
  NAME_REQUIRED: "errors.codes.NAME_REQUIRED",
  CUSTOMER_REQUIRED: "errors.codes.CUSTOMER_REQUIRED",
  INVOICE_NOT_FOUND: "errors.codes.INVOICE_NOT_FOUND",
  NO_TENANT_CONTEXT: "errors.codes.NO_TENANT_CONTEXT",
  UNKNOWN: "errors.codes.UNKNOWN",
  INVALID_PARAMETERS: "errors.codes.INVALID_PARAMETERS",
  NO_FILE_PROVIDED: "errors.codes.NO_FILE_PROVIDED",
  INVALID_FILE_TYPE: "errors.codes.INVALID_FILE_TYPE",
  FILE_TOO_LARGE: "errors.codes.FILE_TOO_LARGE",
  UPLOAD_FAILED: "errors.codes.UPLOAD_FAILED",
};

export function getErrorMessageKey(code: ErrorCode): string {
  return ERROR_CODE_TO_I18N_KEY[code];
}

type TranslateFn = (key: string, values?: Record<string, string | number>) => string;

function extractCode(input: unknown): string | null {
  if (typeof input === "string") return input.trim() || null;
  if (input instanceof Error) {
    const msg = input.message;
    if (typeof msg !== "string") return null;
    const colon = msg.indexOf(":");
    if (colon >= 0) return msg.slice(0, colon).trim();
    return msg.trim();
  }
  if (input && typeof input === "object" && !Array.isArray(input)) {
    const o = input as Record<string, unknown>;
    const code = o.error_code ?? o.errorCode;
    if (typeof code === "string") return code;
  }
  return null;
}

function isDev(): boolean {
  return process.env.NODE_ENV === "development";
}

/**
 * Maps error-like input to a localized message.
 * Supports: Error, { error_code, error_message? }, { ok: false, error_code, error? }
 */
export function mapErrorToMessage(
  t: TranslateFn,
  input: unknown,
  options?: { showDetailsInDev?: boolean }
): string {
  const showDetails = options?.showDetailsInDev ?? isDev();
  const code = extractCode(input);

  if (code && code.includes(".") && !isErrorCode(code)) {
    const translated = t(code);
    if (translated !== code) return translated;
  }

  if (code && isErrorCode(code)) {
    const key = getErrorMessageKey(code);
    const msg = t(key);
    if (showDetails && input instanceof Error && input.message.includes(":")) {
      const detail = input.message.slice(input.message.indexOf(":") + 1).trim();
      if (detail) return `${msg} (${detail})`;
    }
    if (
      showDetails &&
      input &&
      typeof input === "object" &&
      "error_message" in input &&
      typeof (input as { error_message?: string }).error_message === "string"
    ) {
      const detail = (input as { error_message: string }).error_message;
      if (detail) return `${msg} (${detail})`;
    }
    return msg;
  }

  let fallback = t("common.error");
  if (showDetails) {
    if (input instanceof Error && input.message) {
      return `${fallback}: ${input.message}`;
    }
    if (
      input &&
      typeof input === "object" &&
      "error_message" in input &&
      typeof (input as { error_message?: string }).error_message === "string"
    ) {
      return `${fallback}: ${(input as { error_message: string }).error_message}`;
    }
    if (
      input &&
      typeof input === "object" &&
      "error" in input &&
      typeof (input as { error?: string }).error === "string"
    ) {
      return `${fallback}: ${(input as { error: string }).error}`;
    }
  }
  return fallback;
}
