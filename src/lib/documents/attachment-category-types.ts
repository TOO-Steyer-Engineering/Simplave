/**
 * P42e: Attachment category, requirement and rule types.
 * Central type contract for categories, required attachments and rule evaluations.
 */

export type AttachmentCategoryCode =
  | "primary_document"
  | "supporting_evidence"
  | "receipt_scan"
  | "delivery_proof"
  | "payment_proof"
  | "correspondence"
  | "internal_note"
  | "other";

export type AttachmentRequirementCode =
  | "primary_document_required"
  | "receipt_scan_required"
  | "delivery_proof_required"
  | "payment_proof_required";

export type AttachmentRequirementCardinality = "exactly_one" | "at_least_one" | "optional";

export type AttachmentRequirementStatus =
  | "satisfied"
  | "missing"
  | "excess"
  | "not_applicable";

export type AttachmentRequirementViolationCode =
  | "missing_required_attachment"
  | "invalid_category_assignment"
  | "duplicate_singleton_attachment"
  | "requirement_locked";

export type AttachmentCategoryDefinition = {
  code: AttachmentCategoryCode;
  labelKey: string;
  descriptionKey: string;
};

export type AttachmentRequirementDefinition = {
  code: AttachmentRequirementCode;
  category: AttachmentCategoryCode;
  cardinality: AttachmentRequirementCardinality;
  requiredBeforeStatus: string[];
  labelKey: string;
};

export type AttachmentRuleSet = {
  documentType: string;
  allowedCategories: AttachmentCategoryCode[];
  defaultCategory: AttachmentCategoryCode;
  requirements: AttachmentRequirementDefinition[];
  categoryMimeOverrides?: Partial<Record<AttachmentCategoryCode, string[]>>;
  categorySizeOverrides?: Partial<Record<AttachmentCategoryCode, number>>;
};

export type AttachmentRequirementEvaluation = {
  requirementCode: AttachmentRequirementCode;
  category: AttachmentCategoryCode;
  cardinality: AttachmentRequirementCardinality;
  currentCount: number;
  status: AttachmentRequirementStatus;
  labelKey: string;
};

export type AttachmentReadinessIssue = {
  code: AttachmentRequirementViolationCode;
  requirementCode: AttachmentRequirementCode | null;
  category: AttachmentCategoryCode | null;
  messageKey: string;
};
