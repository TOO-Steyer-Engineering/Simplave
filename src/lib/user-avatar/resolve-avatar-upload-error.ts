import { mapErrorToMessage } from "@/lib/errors/mapError";

type TranslateFn = (key: string, values?: Record<string, string | number>) => string;

function extractMessage(input: unknown): string {
  if (input instanceof Error) return input.message;
  if (typeof input === "string") return input;
  if (input && typeof input === "object") {
    const o = input as { error_message?: string; error?: string };
    if (typeof o.error_message === "string") return o.error_message;
    if (typeof o.error === "string") return o.error;
  }
  return "";
}

function isBodySizeLimitMessage(message: string): boolean {
  return /body exceeded.*limit/i.test(message);
}

function isFileTooLarge(input: unknown): boolean {
  if (input === "FILE_TOO_LARGE") return true;
  if (input && typeof input === "object" && "error_code" in input) {
    return (input as { error_code?: string }).error_code === "FILE_TOO_LARGE";
  }
  return false;
}

/** User-facing avatar upload errors — never show Next.js / dev stack details. */
export function resolveAvatarUploadError(t: TranslateFn, input: unknown): string {
  if (isFileTooLarge(input)) {
    return t("nav.account.avatarMaxSize");
  }

  const message = extractMessage(input);
  if (message && isBodySizeLimitMessage(message)) {
    return t("nav.account.avatarMaxSize");
  }

  return mapErrorToMessage(t, input, { showDetailsInDev: false });
}
