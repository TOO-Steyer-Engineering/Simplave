"use client";

import { CircleAlert, ExternalLink, Pencil, Plus } from "lucide-react";
import { FinanceViewDialogSkeleton } from "@/components/ui/loading-skeletons";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { DocumentAttachmentList } from "@/components/company/DocumentAttachmentList";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  ModalDialogBody,
  financeViewDialogContentClass,
  financeViewDialogDateRowClass,
  financeViewDialogFieldGridClass,
  financeViewDialogFooterActionsClass,
  financeViewDialogFooterClass,
  financeViewDialogHeaderClass,
  financeViewDialogMetricStripClass,
  financeViewDialogTitleClass,
  FinanceViewDialogCloseButton,
  FinanceViewDialogLinkButton,
  FinanceViewDialogMetricField,
  FinanceViewDialogPrimaryButton,
  FinanceViewDialogViewField,
} from "@/components/finance/FinanceViewDialogParts";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useT } from "@/i18n/useT";
import {
  loadFinanceDocumentDetailDialog,
  type FinanceDocumentDetailDialogPayload,
} from "@/app/(main)/dashboard/finance/_actions/finance-document-detail-dialog";
import {
  removeDocumentAttachment,
  replaceDocumentAttachment,
  uploadDocumentAttachment,
} from "@/app/(main)/dashboard/finance/_actions/document-attachments";
import type { FinanceCoreDocumentKind } from "@/lib/finance/finance-core-document-kind";
import type { AttachmentCategoryCode } from "@/lib/documents/attachment-category-types";
import { regionalFormatters, type EffectiveRegionalSettings } from "@/lib/regional";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import type { FinanceDocumentDialogTarget } from "@/components/finance/FinanceDocumentListDialogHost";
import { CoreInvoicePaymentsSection } from "@/components/finance/CoreInvoicePaymentsSection";
import { FinanceCoreLineItemsEditor } from "@/components/finance/FinanceCoreLineItemsEditor";
import {
  addFinanceInvoiceLineItemAction,
  addOfferLineItemAction,
  addOrderLineItemAction,
  deleteFinanceInvoiceLineItemAction,
  deleteOfferLineItemAction,
  deleteOrderLineItemAction,
  updateFinanceInvoiceLineItemAction,
  updateOfferLineItemAction,
  updateOrderLineItemAction,
} from "@/app/(main)/dashboard/finance/_actions/finance-core-line-items";
import {
  invoiceLinesAreEditable,
  offerLinesAreEditable,
  orderLinesAreEditable,
} from "@/lib/finance/finance-line-item-totals";
import { financeDocumentListIntent } from "@/lib/finance/finance-document-list-intent";
import { FinanceDocumentWorkbenchActions } from "@/components/finance/FinanceDocumentWorkbenchActions";

const AMOUNT_FIELD_KEYS = new Set(["finance.net", "finance.gross", "finance.tax"]);
const DATE_FIELD_KEYS = new Set([
  "financeInvoices.invoiceDate",
  "finance.dueDate",
  "finance.validUntil",
  "financeOrders.orderDate",
  "financeCreditNotes.issueDate",
  "financeDunning.dueDate",
  "financeDunning.issueDate",
  "common.created",
  "finance.sent",
]);

function statusLabelForKind(
  t: (key: string) => string,
  kind: FinanceCoreDocumentKind,
  status: string,
): string {
  const prefixes: Record<FinanceCoreDocumentKind, string> = {
    invoice: "financeInvoices.status.",
    offer: "financeOffers.status.",
    order: "financeOrders.status.",
    credit_note: "financeCreditNotes.status.",
    dunning: "financeDunning.status.",
  };
  const key = `${prefixes[kind]}${status}`;
  const translated = t(key);
  return translated === key ? status : translated;
}

function splitDocumentDetailFields(fields: FinanceDocumentDetailDialogPayload["fields"]) {
  const dateFields = fields.filter((field) => DATE_FIELD_KEYS.has(field.labelKey));
  const amountFields = fields.filter((field) => AMOUNT_FIELD_KEYS.has(field.labelKey));
  const otherFields = fields.filter(
    (field) => !DATE_FIELD_KEYS.has(field.labelKey) && !AMOUNT_FIELD_KEYS.has(field.labelKey),
  );
  return { dateFields, amountFields, otherFields };
}

function kindTitleKey(kind: FinanceCoreDocumentKind): string {
  switch (kind) {
    case "invoice":
      return "financeInvoices.title";
    case "offer":
      return "financeOffers.title";
    case "order":
      return "financeOrders.title";
    case "credit_note":
      return "financeCreditNotes.title";
    case "dunning":
      return "financeDunning.title";
  }
}

type Props = {
  target: FinanceDocumentDialogTarget | null;
  onOpenChange: (open: boolean) => void;
  regionalSettings: EffectiveRegionalSettings;
  canWrite?: boolean;
};

export function FinanceDocumentDetailDialog({
  target,
  onOpenChange,
  regionalSettings,
  canWrite = false,
}: Props) {
  const t = useT();
  const router = useRouter();
  const fmt = regionalFormatters(regionalSettings);
  const [pending, startTransition] = useTransition();
  const [data, setData] = useState<FinanceDocumentDetailDialogPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback((kind: FinanceCoreDocumentKind, documentId: string) => {
    startTransition(async () => {
      const result = await loadFinanceDocumentDetailDialog(kind, documentId);
      if (!result.ok) {
        setError(result.error);
        setData(null);
        return;
      }
      setError(null);
      setData(result.data);
    });
  }, []);

  useEffect(() => {
    if (!target) {
      setData(null);
      setError(null);
      return;
    }
    reload(target.kind, target.documentId);
  }, [target, reload]);

  const formatFieldValue = (labelKey: string, value: string, currencyCode: string) => {
    if (value === "—") return "—";
    // Mahnstufe 0 ist die Zahlungserinnerung.
    if (labelKey === "financeDunning.level" && value === "0") return t("financeDunning.levelReminder");
    if (AMOUNT_FIELD_KEYS.has(labelKey)) {
      const minor = Number.parseInt(value, 10);
      if (!Number.isNaN(minor)) return fmt.currency(minor, currencyCode);
    }
    if (DATE_FIELD_KEYS.has(labelKey)) {
      try {
        return fmt.date(value);
      } catch {
        return value;
      }
    }
    return value;
  };

  const handleAttachmentMutation = async () => {
    if (!target) return;
    reload(target.kind, target.documentId);
  };

  const open = target != null;
  const fieldGroups = data ? splitDocumentDetailFields(data.fields) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={financeViewDialogContentClass} open={open}>
        {pending && !data ? <FinanceViewDialogSkeleton /> : null}

        {error ? (
          <div className="p-6">
            <p className="text-sm text-destructive">{t("financeDocumentDetail.errors.loadFailed")}</p>
          </div>
        ) : null}

        {data ? (
          <>
            <DialogHeader className={financeViewDialogHeaderClass}>
              <div className="flex flex-wrap items-start justify-between gap-3 pr-24">
                <div className="space-y-1.5">
                  <DialogTitle className={financeViewDialogTitleClass}>
                    {data.documentNumber}
                  </DialogTitle>
                  <DialogDescription>
                    {t(kindTitleKey(data.kind))}
                    {data.customerName ? ` · ${data.customerName}` : ""}
                  </DialogDescription>
                </div>
                <Badge variant={financeDocumentStatusBadgeVariant(data.status)}>
                  {statusLabelForKind(t, data.kind, data.status)}
                </Badge>
              </div>
            </DialogHeader>

            <ModalDialogBody>
              {fieldGroups?.amountFields.length ? (
                <div className={financeViewDialogMetricStripClass}>
                  {fieldGroups.amountFields.map((field) => (
                    <FinanceViewDialogMetricField
                      key={field.labelKey}
                      label={t(field.labelKey)}
                      value={formatFieldValue(field.labelKey, field.value, data.currencyCode)}
                    />
                  ))}
                </div>
              ) : null}

              {fieldGroups?.dateFields.length ? (
                <div
                  className={
                    fieldGroups.dateFields.length >= 3
                      ? financeViewDialogDateRowClass
                      : financeViewDialogFieldGridClass
                  }
                >
                  {fieldGroups.dateFields.map((field) => (
                    <FinanceViewDialogViewField
                      key={field.labelKey}
                      label={t(field.labelKey)}
                      value={formatFieldValue(field.labelKey, field.value, data.currencyCode)}
                    />
                  ))}
                </div>
              ) : null}

              {fieldGroups?.otherFields.length ? (
                <div className={financeViewDialogFieldGridClass}>
                  {fieldGroups.otherFields.map((field) => (
                    <FinanceViewDialogViewField
                      key={field.labelKey}
                      label={t(field.labelKey)}
                      value={formatFieldValue(field.labelKey, field.value, data.currencyCode)}
                    />
                  ))}
                </div>
              ) : null}

              {data.kind === "invoice" || data.kind === "offer" || data.kind === "order" ? (
                <FinanceCoreLineItemsEditor
                  items={data.lineItems}
                  taxRef={{ kind: data.kind, id: data.documentId }}
                  currencyCode={data.currencyCode}
                  headerNetMinor={data.headerNetMinor}
                  canEdit={
                    canWrite &&
                    (data.kind === "invoice"
                      ? invoiceLinesAreEditable(data.status)
                      : data.kind === "order"
                        ? orderLinesAreEditable(data.status)
                        : offerLinesAreEditable(data.status))
                  }
                  regionalSettings={regionalSettings}
                  onAdd={async (input) => {
                    const result =
                      data.kind === "invoice"
                        ? await addFinanceInvoiceLineItemAction(data.documentId, input)
                        : data.kind === "order"
                          ? await addOrderLineItemAction(data.documentId, input)
                          : await addOfferLineItemAction(data.documentId, input);
                    if (result.ok) reload(data.kind, data.documentId);
                    return result;
                  }}
                  onUpdate={async (itemId, input) => {
                    const result =
                      data.kind === "invoice"
                        ? await updateFinanceInvoiceLineItemAction(data.documentId, itemId, input)
                        : data.kind === "order"
                          ? await updateOrderLineItemAction(data.documentId, itemId, input)
                          : await updateOfferLineItemAction(data.documentId, itemId, input);
                    if (result.ok) reload(data.kind, data.documentId);
                    return result;
                  }}
                  onDelete={async (itemId) => {
                    const result =
                      data.kind === "invoice"
                        ? await deleteFinanceInvoiceLineItemAction(data.documentId, itemId)
                        : data.kind === "order"
                          ? await deleteOrderLineItemAction(data.documentId, itemId)
                          : await deleteOfferLineItemAction(data.documentId, itemId);
                    if (result.ok) reload(data.kind, data.documentId);
                    return result;
                  }}
                />
              ) : null}

              {data.kind === "invoice" && data.corePayments && data.status !== "draft" ? (
                <CoreInvoicePaymentsSection
                  payments={data.corePayments}
                  canWrite={canWrite}
                  money={(minor) => fmt.currency(minor, data.currencyCode)}
                  date={(iso) => fmt.date(iso)}
                  onRecorded={() => {
                    if (!target) return;
                    reload(target.kind, target.documentId);
                  }}
                />
              ) : null}

              <DocumentAttachmentList
                items={data.attachments}
                emptyLabel={t("common.noAttachments")}
                allowedCategories={data.allowedCategories as AttachmentCategoryCode[]}
                actions={
                  data.canWrite
                    ? {
                        documentType: data.attachmentDocumentType,
                        documentId: data.documentId,
                        documentStatus: data.status,
                        allowedActions: data.allowedAttachmentActions,
                        onUpload: async (formData) => {
                          const result = await uploadDocumentAttachment(formData);
                          if (result.success) await handleAttachmentMutation();
                          return result;
                        },
                        onRemove: async (formData) => {
                          const result = await removeDocumentAttachment(formData);
                          if (result.success) await handleAttachmentMutation();
                          return result;
                        },
                        onReplace: async (formData) => {
                          const result = await replaceDocumentAttachment(formData);
                          if (result.success) await handleAttachmentMutation();
                          return result;
                        },
                      }
                    : undefined
                }
              />
            </ModalDialogBody>

            <DialogFooter className={financeViewDialogFooterClass} bleed={false}>
              <div className={financeViewDialogFooterActionsClass}>
                {data.createHref ? (
                  <FinanceViewDialogLinkButton
                    href={data.createHref}
                    variant="outline"
                    icon={<Plus aria-hidden />}
                  >
                    {t("financeDocumentDetail.createSameType")}
                  </FinanceViewDialogLinkButton>
                ) : null}
                {data.relatedCreateActions.map((action) => (
                  <FinanceViewDialogLinkButton
                    key={action.key}
                    href={action.href}
                    variant="outline"
                    icon={<Plus aria-hidden />}
                  >
                    {t(`financeDocumentDetail.relatedCreate.${action.key}`)}
                  </FinanceViewDialogLinkButton>
                ))}
                <FinanceDocumentWorkbenchActions
                  kind={data.kind}
                  documentId={data.documentId}
                  status={data.status}
                  canWrite={canWrite}
                />
                {data.fullPageHref ? (
                  <FinanceViewDialogLinkButton
                    href={data.fullPageHref}
                    icon={<ExternalLink aria-hidden />}
                  >
                    {t("financeDocumentDetail.openFullPage")}
                  </FinanceViewDialogLinkButton>
                ) : null}
                {canWrite && data.fullPageHref ? (
                  <FinanceViewDialogPrimaryButton
                    onClick={() => {
                      onOpenChange(false);
                      router.push(data.fullPageHref!);
                    }}
                    icon={<Pencil aria-hidden />}
                  >
                    {financeDocumentListIntent(data.kind, data.status) === "edit-draft"
                      ? t("financeOffers.continueDraft")
                      : t("common.edit")}
                  </FinanceViewDialogPrimaryButton>
                ) : null}
                <FinanceViewDialogCloseButton onClick={() => onOpenChange(false)}>
                  {t("common.close")}
                </FinanceViewDialogCloseButton>
              </div>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
