/**
 * D36: Template Lifecycle and Governance
 * Typed lifecycle model for template definitions.
 * Client-safe: no server imports.
 */

export type TemplateLifecycleStatus =
  | "draft"
  | "review_ready"
  | "active"
  | "archived"
  | "deprecated";

export type TemplateReadinessIssue = {
  key: string;
  i18nKey: string;
};

export type TemplateReadinessResult = {
  isReady: boolean;
  issues: TemplateReadinessIssue[];
};

export type TemplateReadinessInput = {
  hasVersions: boolean;
  activeVersionHasLayout: boolean;
  hasDocumentType: boolean;
  scope: string;
  legalEntityId: string | null;
};

const VALID_TRANSITIONS: Record<TemplateLifecycleStatus, TemplateLifecycleStatus[]> = {
  draft: ["review_ready"],
  review_ready: ["active", "draft"],
  active: ["deprecated", "archived"],
  deprecated: ["archived", "active"],
  archived: [],
};

export function canTransition(
  from: TemplateLifecycleStatus,
  to: TemplateLifecycleStatus
): boolean {
  return (VALID_TRANSITIONS[from] ?? []).includes(to);
}

export function getValidTransitions(status: TemplateLifecycleStatus): TemplateLifecycleStatus[] {
  return VALID_TRANSITIONS[status] ?? [];
}

export function checkTemplateReadiness(input: TemplateReadinessInput): TemplateReadinessResult {
  const issues: TemplateReadinessIssue[] = [];

  if (!input.hasVersions) {
    issues.push({ key: "no_versions", i18nKey: "templates.lifecycle.issues.noVersions" });
  }

  if (!input.activeVersionHasLayout) {
    issues.push({ key: "no_layout", i18nKey: "templates.lifecycle.issues.noLayout" });
  }

  if (!input.hasDocumentType) {
    issues.push({ key: "no_document_type", i18nKey: "templates.lifecycle.issues.noDocumentType" });
  }

  if (input.scope === "legal_entity_specific" && !input.legalEntityId) {
    issues.push({ key: "no_legal_entity", i18nKey: "templates.lifecycle.issues.noLegalEntity" });
  }

  return { isReady: issues.length === 0, issues };
}

export function isTemplateEditable(status: TemplateLifecycleStatus): boolean {
  return status === "draft" || status === "review_ready";
}

export function isTemplateResolvable(status: TemplateLifecycleStatus): boolean {
  return status === "active" || status === "deprecated";
}

export function isTemplateDeprecatedWarning(status: TemplateLifecycleStatus): boolean {
  return status === "deprecated";
}
