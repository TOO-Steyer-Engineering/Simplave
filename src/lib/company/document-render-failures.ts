/**
 * D37: Document Render Failure Model
 * Typed render failures for the canonical render pipeline.
 * Client-safe: no server imports.
 */

export type RenderFailureType =
  | "no_template"
  | "no_snapshot"
  | "pdf_generation_error"
  | "letterhead_load_error"
  | "variable_resolution_warning"
  | "unknown_error";

export type RenderFailure = {
  type: RenderFailureType;
  severity: "blocker" | "warning" | "error";
  message: string;
  i18nKey: string;
};

export type RenderResult<T = unknown> = {
  success: boolean;
  data: T | null;
  failures: RenderFailure[];
  warnings: string[];
};

export function createRenderBlocker(
  type: RenderFailureType,
  message: string,
  i18nKey: string
): RenderFailure {
  return { type, severity: "blocker", message, i18nKey };
}

export function createRenderWarning(
  type: RenderFailureType,
  message: string,
  i18nKey: string
): RenderFailure {
  return { type, severity: "warning", message, i18nKey };
}

export function createRenderError(
  type: RenderFailureType,
  message: string,
  i18nKey: string
): RenderFailure {
  return { type, severity: "error", message, i18nKey };
}

export function hasBlockers(failures: RenderFailure[]): boolean {
  return failures.some((f) => f.severity === "blocker");
}

export function getBlockers(failures: RenderFailure[]): RenderFailure[] {
  return failures.filter((f) => f.severity === "blocker");
}

export function getWarnings(failures: RenderFailure[]): RenderFailure[] {
  return failures.filter((f) => f.severity === "warning");
}

export function summarizeRenderResult(result: RenderResult): string {
  if (result.success) {
    const warnCount = result.warnings.length;
    return warnCount > 0 ? `Render OK (${warnCount} warnings)` : "Render OK";
  }
  const blockerCount = getBlockers(result.failures).length;
  return `Render blocked (${blockerCount} blockers)`;
}
