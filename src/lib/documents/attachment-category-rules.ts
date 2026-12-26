/**
 * P42e: Declarative attachment rules per document type.
 * Central configuration for allowed categories, requirements and constraints.
 */

import type {
  AttachmentRuleSet,
  AttachmentCategoryCode,
  AttachmentRequirementDefinition,
} from "./attachment-category-types";

const STANDARD_CATEGORIES: AttachmentCategoryCode[] = [
  "primary_document",
  "supporting_evidence",
  "correspondence",
  "internal_note",
  "other",
];

const RULE_SETS: Record<string, AttachmentRuleSet> = {
  payment_confirmation: {
    documentType: "payment_confirmation",
    allowedCategories: [...STANDARD_CATEGORIES, "payment_proof"],
    defaultCategory: "payment_proof",
    requirements: [
      {
        code: "payment_proof_required",
        category: "payment_proof",
        cardinality: "optional",
        requiredBeforeStatus: ["confirmed"],
        labelKey: "attachmentRequirements.paymentProofRequired",
      },
    ],
  },
  receipt: {
    documentType: "receipt",
    allowedCategories: [...STANDARD_CATEGORIES, "receipt_scan"],
    defaultCategory: "receipt_scan",
    requirements: [
      {
        code: "receipt_scan_required",
        category: "receipt_scan",
        cardinality: "optional",
        requiredBeforeStatus: ["finalized"],
        labelKey: "attachmentRequirements.receiptScanRequired",
      },
    ],
  },
  expense_receipt: {
    documentType: "expense_receipt",
    allowedCategories: [...STANDARD_CATEGORIES, "receipt_scan"],
    defaultCategory: "receipt_scan",
    requirements: [
      {
        code: "receipt_scan_required",
        category: "receipt_scan",
        cardinality: "at_least_one",
        requiredBeforeStatus: ["submitted", "approved"],
        labelKey: "attachmentRequirements.receiptScanRequired",
      },
    ],
  },
  dunning: {
    documentType: "dunning",
    allowedCategories: STANDARD_CATEGORIES,
    defaultCategory: "primary_document",
    requirements: [],
  },
  delivery_note: {
    documentType: "delivery_note",
    allowedCategories: [...STANDARD_CATEGORIES, "delivery_proof"],
    defaultCategory: "delivery_proof",
    requirements: [
      {
        code: "delivery_proof_required",
        category: "delivery_proof",
        cardinality: "optional",
        requiredBeforeStatus: ["finalized"],
        labelKey: "attachmentRequirements.deliveryProofRequired",
      },
    ],
  },
  proforma_invoice: {
    documentType: "proforma_invoice",
    allowedCategories: STANDARD_CATEGORIES,
    defaultCategory: "primary_document",
    requirements: [],
  },
  tenant_task: {
    documentType: "tenant_task",
    allowedCategories: ["receipt_scan", "supporting_evidence", "correspondence", "internal_note", "other"],
    defaultCategory: "other",
    requirements: [],
  },
};

const DEFAULT_RULE_SET: AttachmentRuleSet = {
  documentType: "_default",
  allowedCategories: STANDARD_CATEGORIES,
  defaultCategory: "other",
  requirements: [],
};

export function getAttachmentRuleSet(documentType: string): AttachmentRuleSet {
  return RULE_SETS[documentType] ?? DEFAULT_RULE_SET;
}

export function getAttachmentRequirementDefinitions(
  documentType: string
): AttachmentRequirementDefinition[] {
  return getAttachmentRuleSet(documentType).requirements;
}

export function isAttachmentCategoryAllowed(
  documentType: string,
  category: AttachmentCategoryCode
): boolean {
  return getAttachmentRuleSet(documentType).allowedCategories.includes(category);
}

export function getDefaultAttachmentCategory(
  documentType: string
): AttachmentCategoryCode {
  return getAttachmentRuleSet(documentType).defaultCategory;
}
