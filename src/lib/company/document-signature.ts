/**
 * P27: Document Signature Strategy
 * Signature readiness model and classification for document types.
 * First integration step: type classification and status model.
 */

export type SignatureRequirement = "required" | "optional" | "not_applicable";

export type SignatureMethod = "internal_approval" | "external_esignature" | "manual_wet_signature" | "none";

export type SignatureStatus = "not_started" | "pending" | "signed" | "declined" | "expired";

export type DocumentSignatureConfig = {
  requirement: SignatureRequirement;
  preferredMethod: SignatureMethod;
  fallbackMethod: SignatureMethod;
};

const SIGNATURE_CONFIG: Record<string, DocumentSignatureConfig> = {
  hr_contract: {
    requirement: "required",
    preferredMethod: "manual_wet_signature",
    fallbackMethod: "external_esignature",
  },
  invoice: {
    requirement: "not_applicable",
    preferredMethod: "none",
    fallbackMethod: "none",
  },
  offer: {
    requirement: "optional",
    preferredMethod: "internal_approval",
    fallbackMethod: "manual_wet_signature",
  },
  order: {
    requirement: "optional",
    preferredMethod: "internal_approval",
    fallbackMethod: "none",
  },
  credit_note: {
    requirement: "not_applicable",
    preferredMethod: "none",
    fallbackMethod: "none",
  },
  dunning: {
    requirement: "not_applicable",
    preferredMethod: "none",
    fallbackMethod: "none",
  },
  delivery_note: {
    requirement: "optional",
    preferredMethod: "manual_wet_signature",
    fallbackMethod: "none",
  },
  hr_letter: {
    requirement: "optional",
    preferredMethod: "internal_approval",
    fallbackMethod: "manual_wet_signature",
  },
  proforma_invoice: {
    requirement: "not_applicable",
    preferredMethod: "none",
    fallbackMethod: "none",
  },
  receipt: {
    requirement: "not_applicable",
    preferredMethod: "none",
    fallbackMethod: "none",
  },
  expense_receipt: {
    requirement: "not_applicable",
    preferredMethod: "none",
    fallbackMethod: "none",
  },
  payment_confirmation: {
    requirement: "not_applicable",
    preferredMethod: "none",
    fallbackMethod: "none",
  },
};

export function getSignatureConfig(documentType: string): DocumentSignatureConfig {
  return SIGNATURE_CONFIG[documentType] ?? {
    requirement: "not_applicable",
    preferredMethod: "none",
    fallbackMethod: "none",
  };
}

export function isSignatureRequired(documentType: string): boolean {
  return getSignatureConfig(documentType).requirement === "required";
}

export function isSignatureOptional(documentType: string): boolean {
  return getSignatureConfig(documentType).requirement === "optional";
}

export function needsExternalSignature(documentType: string): boolean {
  const config = getSignatureConfig(documentType);
  return config.preferredMethod === "external_esignature" || config.fallbackMethod === "external_esignature";
}
