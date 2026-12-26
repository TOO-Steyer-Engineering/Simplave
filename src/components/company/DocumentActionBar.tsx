"use client";
import { Button } from "@/components/ui/button";

import { getSignatureConfig } from "@/lib/company/document-signature";
import { classifyDocumentCompliance, getRetentionYears } from "@/lib/permissions/document-action-permissions";
import { DocumentComplianceBadge } from "./DocumentComplianceBadge";
import type { ComplianceClassification } from "@/lib/permissions/document-action-permissions";

type DocumentActionBarProps = {
  documentType: string;
  currentStatus: string;
  labels?: {
    finalize?: string;
    approve?: string;
    reject?: string;
    signatureRequired?: string;
    signatureOptional?: string;
    noSignature?: string;
  };
};

export function DocumentActionBar({ documentType, currentStatus, labels = {} }: DocumentActionBarProps) {
  const {
    finalize = "Finalize",
    approve = "Approve",
    reject = "Reject",
    signatureRequired = "Signature required",
    signatureOptional = "Signature optional",
    noSignature = "No signature needed",
  } = labels;

  const sigConfig = getSignatureConfig(documentType);
  const classification = classifyDocumentCompliance(documentType);
  const retention = getRetentionYears(classification as ComplianceClassification);

  const isDraft = currentStatus === "draft";
  const sigLabel = sigConfig.requirement === "required"
    ? signatureRequired
    : sigConfig.requirement === "optional"
    ? signatureOptional
    : noSignature;

  return (
    <div className="ui-section p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <DocumentComplianceBadge classification={classification as ComplianceClassification} retentionYears={retention} />
          <span className="text-xs text-[var(--shell-text-muted)]">{sigLabel}</span>
        </div>
        {isDraft && (
          <div className="flex gap-2">
            <Button variant="success" size="sm" type="button" disabled title={finalize}>
              {finalize}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
