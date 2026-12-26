import type { FinanceCoreDocumentKind } from "@/lib/finance/finance-core-document-kind";

export type FinanceDocumentListIntent = "edit-draft" | "open";

const OFFER_DRAFT_STATUSES = new Set(["draft", "request"]);

export function isOfferDraftStatus(status: string | null | undefined): boolean {
  return Boolean(status && OFFER_DRAFT_STATUSES.has(status));
}

/**
 * Entwürfe, die ein Admin (finance.manage) ganz löschen darf: noch nicht versendet, keine
 * gebuchte Nummer. Aufträge haben keinen Entwurfsstatus.
 */
export function isFinanceDeletableDraft(
  kind: FinanceCoreDocumentKind,
  status: string | null | undefined,
): boolean {
  if (kind === "offer") return isOfferDraftStatus(status);
  if (kind === "order") return false;
  return status === "draft";
}

export function financeDocumentListIntent(
  kind: FinanceCoreDocumentKind,
  status: string | null | undefined,
): FinanceDocumentListIntent {
  if (kind === "offer" && isOfferDraftStatus(status)) return "edit-draft";
  return "open";
}

export type FinanceDocumentListContextActionSpec = {
  id: "open-page" | "open-view";
  labelKey: "financeOffers.continueDraft" | "projects.list.open" | "common.details";
  separatorBefore?: boolean;
};

export type OfferListContextActionSpec = FinanceDocumentListContextActionSpec;

export function buildFinanceDocumentListContextActionSpecs(
  kind: FinanceCoreDocumentKind,
  status: string | null | undefined,
): FinanceDocumentListContextActionSpec[] {
  if (financeDocumentListIntent(kind, status) === "edit-draft") {
    return [{ id: "open-page", labelKey: "financeOffers.continueDraft" }];
  }
  return [
    { id: "open-page", labelKey: "projects.list.open" },
    { id: "open-view", labelKey: "common.details", separatorBefore: true },
  ];
}

export function buildOfferListContextActionSpecs(
  status: string | null | undefined,
): FinanceDocumentListContextActionSpec[] {
  return buildFinanceDocumentListContextActionSpecs("offer", status);
}

export function financeDocumentListLinkLabel(args: {
  intent: FinanceDocumentListIntent;
  documentNumber: string | null | undefined;
  draftLabel: string;
}): string {
  const number = args.documentNumber?.trim() ?? "";
  if (args.intent === "edit-draft") {
    if (!number) return args.draftLabel;
    return `${number} · ${args.draftLabel}`;
  }
  return number || args.draftLabel;
}
