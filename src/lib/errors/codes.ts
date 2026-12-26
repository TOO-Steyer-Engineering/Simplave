/**
 * Central list of error codes for the application.
 * Use SCREAMING_SNAKE_CASE. Server returns these; client maps to i18n.
 */
export const ERROR_CODES = {
  UNAUTHENTICATED: "UNAUTHENTICATED",
  TENANT_NOT_SET: "TENANT_NOT_SET",
  MISSING_FIELDS: "MISSING_FIELDS",
  INVALID_ROLE: "INVALID_ROLE",
  NAME_REQUIRED: "NAME_REQUIRED",
  CUSTOMER_REQUIRED: "CUSTOMER_REQUIRED",
  INVOICE_NOT_FOUND: "INVOICE_NOT_FOUND",
  NO_TENANT_CONTEXT: "NO_TENANT_CONTEXT",
  UNKNOWN: "UNKNOWN",
  INVALID_PARAMETERS: "INVALID_PARAMETERS",
  NO_FILE_PROVIDED: "NO_FILE_PROVIDED",
  INVALID_FILE_TYPE: "INVALID_FILE_TYPE",
  FILE_TOO_LARGE: "FILE_TOO_LARGE",
  UPLOAD_FAILED: "UPLOAD_FAILED",
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

export function isErrorCode(v: unknown): v is ErrorCode {
  if (typeof v !== "string") return false;
  return v in ERROR_CODES;
}
