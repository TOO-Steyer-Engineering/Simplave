"use client";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { appToast } from "@/lib/ui/app-toast";
import { useT } from "@/i18n/useT";
import { mapErrorToMessage } from "@/lib/errors/mapError";
import { EffectiveBankAccountCard } from "@/components/company/EffectiveBankAccountCard";
import { CompanyBankSelector } from "@/components/company/CompanyBankSelector";
import { isBankContextEditable } from "@/lib/company/bank-context-locking";
import type { CompanyBankAccount } from "@/lib/company/company-bank-account-types";
import { DocumentMetaSummary } from "@/components/company/DocumentMetaSummary";
import { DocumentStatusConsequences } from "@/components/company/DocumentStatusConsequences";
import { DocumentDeliverySummary } from "@/components/company/DocumentDeliverySummary";
import { DocumentAuditTimeline, buildTimelineEvents } from "@/components/company/DocumentAuditTimeline";
import type { DocumentLifecycleStage } from "@/lib/company/document-lifecycle";
import {
  setOfferStatusAccepted,
  setOfferStatusRejected,
  updateOfferBankAccount,
  updateOfferCurrency,
  updateOfferNumber,
  updateOfferValidUntil,
} from "./actions";
import { pickCorrespondentForCurrency } from "@/lib/company/company-bank-correspondent";
import type { CompanyBankCorrespondentSnapshot } from "@/lib/company/company-bank-correspondent";
import { previewEffectiveBankCard } from "@/lib/company/preview-effective-bank-card";
import { CurrencyCombobox } from "@/components/system/CurrencyCombobox";
import { regionalFormatters, type EffectiveRegionalSettings } from "@/lib/regional";
import { FinanceDocumentSubjectField } from "@/components/finance/FinanceDocumentSubjectField";
import { DatePicker } from "@/components/ui/date-picker";
import { FinanceDocumentWorkbenchActions } from "@/components/finance/FinanceDocumentWorkbenchActions";
import { FinanceCoreLineItemsEditor } from "@/components/finance/FinanceCoreLineItemsEditor";
import { isFinanceLineType } from "@/lib/finance/finance-line-item-totals";
import { OfferPositionsImport } from "@/components/finance/OfferPositionsImport";
import { FinanceDocumentSendDialog } from "@/components/finance/FinanceDocumentSendDialog";
import { FinanceDocumentTextField } from "@/components/finance/FinanceDocumentTextField";
import { OfferOrderConfirmations, OfferSplitDialog } from "@/components/finance/OfferOrderConfirmations";
import { OfferRejectConfirmDialog } from "@/components/finance/OfferRejectConfirmDialog";
import { FinanceStatusConfirmDialog } from "@/components/finance/FinanceStatusConfirmDialog";
import { deleteFinanceDraftDocument } from "@/app/(main)/dashboard/finance/_actions/finance-draft-delete";
import { isFinanceDeletableDraft } from "@/lib/finance/finance-document-list-intent";
import type { OfferSplitData } from "@/lib/finance/offer-order-split.server";
import type { DocumentTextTemplate } from "@/lib/finance/document-texts.server";
import {
  addOfferLineItemAction,
  deleteOfferLineItemAction,
  reorderLineItemsAction,
  deleteAllOfferLineItemsAction,
  updateOfferLineItemAction,
} from "@/app/(main)/dashboard/finance/_actions/finance-core-line-items";
import { offerLinesAreEditable } from "@/lib/finance/finance-line-item-totals";
import { FinanceCustomerNameLink } from "@/components/finance/FinanceCustomerNameLink";
import { FinancePartyListDialogHost } from "@/components/finance/FinancePartyListDialogHost";
import type { CustomerFormInitial } from "@/components/finance/CustomerFormDialog";
import { DocumentPageShell } from "@/components/finance/document-page/DocumentPageShell";
import { DocumentMoreMenu } from "@/components/finance/document-page/DocumentMoreMenu";
import { Routes } from "@/lib/routes";
import { forgetBackPath } from "@/lib/nav/back-history";
import type { ReactNode } from "react";

type OfferRow = {
  id: string;
  offer_number: string;
  status: string;
  currency_code: string;
  total_net_minor: number;
  total_gross_minor: number;
  valid_until: string | null;
  revision: number;
  locked_at: string | null;
  sent_at: string | null;
  created_at: string;
  is_current_revision: boolean;
  parent_document_id: string | null;
  subject: string | null;
};

type OfferItemRow = {
  id: string;
  tax_rate_id?: string | null;
  tax_rate_bps?: number | null;
  description: string;
  details?: string | null;
  line_type?: string | null;
  quantity: number;
  unit: string | null;
  unit_price_minor: number;
  position: number;
  total_net_minor: number;
};

type DocumentMetaProps = {
  legalEntityName: string | null;
  legalEntitySource: "explicit" | "project" | "primary" | "none";
  snapshotPresent: boolean;
  recipientEmail: string | null;
  mailModeEnabled: boolean;
  hasActiveMailIdentity: boolean;
};

type EffectiveBankProp =
  | { resolved: NonNullable<React.ComponentProps<typeof EffectiveBankAccountCard>["resolved"]>; snapshotFrozen?: boolean }
  | { resolved: null };

type Props = {
  offer: OfferRow;
  items: OfferItemRow[];
  customerName: string;
  customerId: string | null;
  customerViewById: Record<string, CustomerFormInitial>;
  canWrite: boolean;
  canManage: boolean;
  bankAccounts?: CompanyBankAccount[];
  bank_account_id?: string | null;
  effectiveBank?: EffectiveBankProp;
  effectiveBankAccountId?: string | null;
  correspondentsByAccountId?: Record<string, CompanyBankCorrespondentSnapshot[]>;
  documentMeta?: DocumentMetaProps;
  regionalSettings: EffectiveRegionalSettings;
  /** Einleitung und Schlusstext (null = Standardvorlage). */
  texts?: { intro: string | null; closing: string | null };
  textTemplates?: DocumentTextTemplate[];
  /** Auftragsbestätigungen zu diesem Angebot (auch mehrere, je Kundenbestellung). */
  orderSplit?: OfferSplitData;
  /** Rechte Spalte (Verknüpft, Dateien, Notizen), vom Server gerendert. */
  side?: ReactNode;
  /** Versandbereitschaft (Mailkonto, Empfänger) für „Verlauf und Details“. */
  mailHandoff?: ReactNode;
};

/** Angebotsnummer im Entwurf: speichert beim Verlassen des Felds, Enter bestätigt. */
function OfferNumberField({ offerId, initial }: { offerId: string; initial: string }) {
  const t = useT();
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  useEffect(() => setValue(initial), [initial]);

  async function save() {
    const next = value.trim();
    if (next === initial) return;
    setSaving(true);
    const res = await updateOfferNumber(offerId, next);
    setSaving(false);
    if (!res.ok) {
      appToast.error(t(res.error));
      setValue(initial);
      return;
    }
    appToast.success(t("financeOffers.numberEdit.saved"));
    router.refresh();
  }

  return (
    <input
      value={value}
      disabled={saving}
      aria-label={t("financeOffers.offerNumber")}
      data-offer-number-input
      maxLength={40}
      className="mt-1 h-8 w-full rounded-[5px] border !border-[color:var(--input)] bg-transparent px-2.5 font-mono font-medium outline-none focus-visible:outline-2 focus-visible:outline-[var(--theme-brand-primary)]"
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => void save()}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setValue(initial);
      }}
    />
  );
}



const OFFER_STATUS_TO_LIFECYCLE: Record<string, DocumentLifecycleStage> = {
  request: "draft",
  draft: "draft",
  sent: "sent",
  negotiation: "sent",
  accepted: "accepted",
  rejected: "rejected",
};

export function OfferDetailClient({
  offer,
  items,
  texts = { intro: null, closing: null },
  textTemplates = [],
  orderSplit,
  customerName,
  customerId,
  customerViewById,
  canWrite,
  canManage,
  bankAccounts = [],
  bank_account_id: initialBankId = null,
  effectiveBank,
  effectiveBankAccountId = null,
  correspondentsByAccountId = {},
  documentMeta,
  regionalSettings,
  side,
  mailHandoff,
}: Props) {
  const t = useT();
  const router = useRouter();
  const fmt = regionalFormatters(regionalSettings);
  const [submitting, setSubmitting] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [selectedBankId, setSelectedBankId] = useState<string | null>(initialBankId ?? null);
  const [validUntil, setValidUntil] = useState(offer.valid_until ?? "");

  const isBankEditable = isBankContextEditable("quote_pdf", offer.status);
  const lifecycleStage = OFFER_STATUS_TO_LIFECYCLE[offer.status] ?? "draft";
  const selectedBank = bankAccounts.find((account) => account.id === selectedBankId) ?? null;
  const displayedBankAccountId = selectedBankId ?? effectiveBankAccountId ?? null;
  const correspondent = pickCorrespondentForCurrency(
    displayedBankAccountId ? (correspondentsByAccountId[displayedBankAccountId] ?? []) : [],
    offer.currency_code,
  );
  const displayedBank = selectedBank
    ? previewEffectiveBankCard(selectedBank, correspondent)
    : (effectiveBank?.resolved ?? null);

  useEffect(() => {
    setSelectedBankId(initialBankId ?? null);
  }, [initialBankId]);

  useEffect(() => {
    setValidUntil(offer.valid_until ?? "");
  }, [offer.valid_until]);
  const isDraft = offer.status === "draft" || offer.status === "request";
  const canSend = isDraft;
  const canAcceptReject = offer.status === "sent" || offer.status === "negotiation";

  const statusLabels: Record<string, string> = {
    request: t("financeOffers.status.request"),
    draft: t("financeOffers.status.draft"),
    sent: t("financeOffers.status.sent"),
    negotiation: t("financeOffers.status.negotiation"),
    accepted: t("financeOffers.status.accepted"),
    rejected: t("financeOffers.status.rejected"),
  };


  function handleSend() {
    setError(null);
    setSendOpen(true);
  }

  const [afterAcceptOpen, setAfterAcceptOpen] = useState(false);
  const [rejectConfirmOpen, setRejectConfirmOpen] = useState(false);

  async function handleAccept() {
    setSubmitting(true);
    setError(null);
    try {
      await setOfferStatusAccepted(offer.id);
      // Gleich weiter zur Auftragsbestätigung, wenn noch Positionen offen sind.
      if (orderSplit?.rows.some((r) => r.lineType === "item" && r.remaining > 0)) {
        setAfterAcceptOpen(true);
        router.refresh();
      } else {
        window.location.reload();
      }
    } catch (err) {
      setError(mapErrorToMessage(t, err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReject() {
    setSubmitting(true);
    setError(null);
    try {
      await setOfferStatusRejected(offer.id);
      window.location.reload();
    } catch (err) {
      setError(mapErrorToMessage(t, err));
    } finally {
      setSubmitting(false);
    }
  }

  function applyBankAccount(nextId: string | null = selectedBankId) {
    startTransition(async () => {
      const res = await updateOfferBankAccount({
        offer_id: offer.id,
        bank_account_id: nextId?.trim() || null,
      });
      if (!res.ok) {
        const msg = res.error?.startsWith?.("company.") ? t(res.error) : res.error;
        window.alert(msg);
        return;
      }
      router.refresh();
    });
  }

  function applyCurrency(next: string) {
    startTransition(async () => {
      const res = await updateOfferCurrency({ offer_id: offer.id, currency_code: next });
      if (!res.ok) {
        setError(res.error === "INVALID_CURRENCY" ? t("finance.currency") : mapErrorToMessage(t, new Error(res.error)));
        return;
      }
      router.refresh();
    });
  }

  function applyValidUntil(next: string) {
    setValidUntil(next);
    startTransition(async () => {
      try {
        await updateOfferValidUntil(offer.id, next || null);
        router.refresh();
      } catch (err) {
        setError(mapErrorToMessage(t, err));
      }
    });
  }

  const editable = canWrite && offerLinesAreEditable(offer.status);
  const openItems = orderSplit?.rows.some((r) => r.lineType === "item" && r.remaining > 0) ?? false;
  const [splitOpen, setSplitOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const canDeleteDraft = canManage && isFinanceDeletableDraft("offer", offer.status);

  async function deleteDraft() {
    setSubmitting(true);
    const res = await deleteFinanceDraftDocument("offer", offer.id, { fromDetailPage: true });
    if (!res.ok) {
      setSubmitting(false);
      setDeleteOpen(false);
      appToast.error(t(res.error));
      return;
    }
    appToast.success(t("financeDrafts.deleted"));
    router.replace(forgetBackPath(window.location.pathname) ?? Routes.finance.offers);
  }

  const headerActions = (
    <>
      <FinanceDocumentWorkbenchActions
        kind="offer"
        documentId={offer.id}
        status={offer.status}
        canWrite={canWrite}
      />
      {canSend && canWrite ? (
        <>
          <Button variant="default" size="default" type="button" onClick={handleSend} disabled={submitting} data-offer-send>
            {t("financeOffers.sendOffer")}
          </Button>
          <FinanceDocumentSendDialog
            kind="offer"
            documentId={offer.id}
            typeLabel={t("financeMail.settings.kind.offer")}
            open={sendOpen}
            onOpenChange={setSendOpen}
            onSent={() => window.location.reload()}
          />
        </>
      ) : null}
      {canAcceptReject && canManage ? (
        <>
          <Button variant="default" size="default" type="button" onClick={handleAccept} disabled={submitting} data-offer-accept>
            {t("financeDocumentPage.acceptAndConfirm")}
          </Button>
          <DocumentMoreMenu
            actions={[
              {
                id: "reject",
                label: t("financeOffers.listStatus.reject"),
                destructive: true,
                disabled: submitting,
                onSelect: () => setRejectConfirmOpen(true),
              },
            ]}
          />
        </>
      ) : null}
      {canDeleteDraft ? (
        <>
          <DocumentMoreMenu
            actions={[
              {
                id: "delete-draft",
                label: t("financeDocumentPage.deleteDraft"),
                destructive: true,
                disabled: submitting,
                onSelect: () => setDeleteOpen(true),
              },
            ]}
          />
          <FinanceStatusConfirmDialog
            open={deleteOpen}
            title={t("financeDrafts.deleteTitle")}
            description={t("financeDrafts.deleteDescription")}
            confirmLabel={t("financeDrafts.delete")}
            busy={submitting}
            onConfirm={() => void deleteDraft()}
            onCancel={() => setDeleteOpen(false)}
          />
        </>
      ) : null}
      {offer.status === "accepted" && canWrite && openItems ? (
        <Button variant="default" size="default" type="button" onClick={() => setSplitOpen(true)} data-offer-header-split>
          {t("financeOffers.split.create")}
        </Button>
      ) : null}
    </>
  );

  return (
    <FinancePartyListDialogHost customerViewById={customerViewById} canWrite={canWrite}>
      <DocumentPageShell
        dataAttr="offer"
        backHref={Routes.finance.offers}
        backLabel={t("financeDocumentPage.back.offers")}
        number={editable ? <OfferNumberField offerId={offer.id} initial={offer.offer_number} /> : offer.offer_number}
        status={offer.status}
        statusLabel={statusLabels[offer.status] ?? offer.status}
        subline={
          <>
            <span className="inline-flex align-baseline [&>*]:!inline [&>*]:!w-auto [&>*]:!p-0">
              <FinanceCustomerNameLink customerId={customerId} name={customerName} />
            </span>
            {offer.subject ? ` · ${offer.subject}` : ""}
            {offer.locked_at ? <Lock className="ml-1.5 inline size-3.5 align-[-2px] text-[var(--shell-text-muted)]" aria-hidden /> : null}
          </>
        }
        actions={headerActions}
        notice={
          error ? (
            <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-2 text-sm text-[var(--status-bad-fg)]">
              {error}
            </div>
          ) : null
        }
        facts={[
          { id: "date", label: t("financeDocumentPage.facts.date"), value: fmt.date(offer.created_at) },
          {
            id: "validUntil",
            label: t("financeDocumentPage.facts.validUntil"),
            value: editable ? (
              <DatePicker value={validUntil} onChange={applyValidUntil} className="h-7 w-full justify-start px-0 text-left text-[15px] font-semibold [&_svg]:hidden" />
            ) : offer.valid_until ? (
              fmt.date(offer.valid_until)
            ) : (
              "—"
            ),
          },
          {
            id: "revision",
            label: t("financeDocumentPage.facts.revision"),
            value: (
              <span className="inline-flex items-center gap-2">
                {offer.revision}
                {!offer.is_current_revision ? (
                  <span className="ui-status ui-status--warn rounded px-1.5 py-0.5 text-xs font-medium">
                    {t("company.versioning.superseded")}
                  </span>
                ) : null}
              </span>
            ),
          },
          {
            id: "currency",
            label: t("financeDocumentPage.facts.currency"),
            value: editable ? (
              <CurrencyCombobox
                value={offer.currency_code}
                onChange={applyCurrency}
                className="w-full"
                triggerClassName="h-7 w-full justify-start border-0 px-0 text-[15px] font-semibold shadow-none"
              />
            ) : (
              offer.currency_code
            ),
          },
          { id: "net", label: t("financeDocumentPage.facts.net"), value: fmt.currency(offer.total_net_minor, offer.currency_code), numeric: true },
          { id: "gross", label: t("financeDocumentPage.facts.gross"), value: fmt.currency(offer.total_gross_minor, offer.currency_code), numeric: true },
        ]}
        side={side}
        detailsLabel={t("financeDocumentPage.details")}
        details={
          <>
            {mailHandoff}
      {displayedBank || effectiveBank || (canWrite && isBankEditable && bankAccounts.length > 0) ? (
        <EffectiveBankAccountCard
          resolved={displayedBank ?? null}
          snapshotFrozen={
            selectedBank
              ? false
              : effectiveBank?.resolved != null
                ? (effectiveBank as { snapshotFrozen?: boolean }).snapshotFrozen
                : undefined
          }
          correspondent={correspondent}
          documentCurrency={offer.currency_code}
        >
          {canWrite && isBankEditable && bankAccounts.length > 0 ? (
            <div className="mt-4 border-t border-[var(--shell-border-subtle)] pt-3">
              <p className="text-xs text-[var(--shell-text-muted)]">{t("company.bank.selector.hint")}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <CompanyBankSelector
                  accounts={bankAccounts}
                  value={selectedBankId}
                  onChange={setSelectedBankId}
                  disabled={pending}
                  excludeInactive
                />
                <Button variant="default" size="default" type="button" disabled={pending} onClick={() => applyBankAccount()}>
                  {pending ? t("financeOffers.bank.saving") : t("financeOffers.bank.save")}
                </Button>
              </div>
            </div>
          ) : null}
        </EffectiveBankAccountCard>
      ) : null}

      {documentMeta && (
        <>
          <DocumentMetaSummary
            documentType="quote"
            status={offer.status}
            legalEntityName={documentMeta.legalEntityName}
            legalEntitySource={documentMeta.legalEntitySource}
            snapshotPresent={documentMeta.snapshotPresent}
          />
          {offer.sent_at && (
            <DocumentDeliverySummary
              deliveredAt={offer.sent_at}
              deliveryChannel="manual_download"
              snapshotPresent={documentMeta.snapshotPresent}
              legalEntityName={documentMeta.legalEntityName}
              templateName={null}
              revisionNumber={offer.revision}
            />
          )}
          <DocumentAuditTimeline
            events={buildTimelineEvents({
              createdAt: offer.created_at,
              status: offer.status,
              sentAt: offer.sent_at,
              snapshotPresent: documentMeta.snapshotPresent,
              revisionNumber: offer.revision,
              parentDocumentId: offer.parent_document_id,
              legalEntityName: documentMeta.legalEntityName,
            })}
          />
        </>
      )}

            {canSend && canWrite ? (
              <DocumentStatusConsequences currentStatus={lifecycleStage} targetStatus="sent" documentType="quote" />
            ) : null}
          </>
        }
      >
        {editable ? (
          <FinanceDocumentSubjectField kind="offer" id={offer.id} initialSubject={offer.subject} canWrite={canWrite} />
        ) : null}
      <FinanceDocumentTextField
        kind="offer"
        documentId={offer.id}
        part="intro"
        value={texts.intro}
        templates={textTemplates.filter((tpl) => tpl.part === "intro")}
        canEdit={canWrite && offerLinesAreEditable(offer.status)}
      />

      <FinanceCoreLineItemsEditor
        items={items.map((item) => ({
          id: item.id,
          position: item.position,
          description: item.description,
          details: item.details ?? null,
          lineType: isFinanceLineType(item.line_type) ? item.line_type : "item",
          quantity: Number(item.quantity),
          unit: item.unit,
          unitPriceMinor: item.unit_price_minor,
          netMinor: item.total_net_minor,
          taxRateId: item.tax_rate_id ?? null,
          taxRateBps: item.tax_rate_bps ?? 0,
        }))}
        taxRef={{ kind: "offer", id: offer.id }}
        withDetails
        currencyCode={offer.currency_code}
        headerNetMinor={offer.total_net_minor}
        canEdit={canWrite && offerLinesAreEditable(offer.status)}
        regionalSettings={regionalSettings}
        headerExtra={
          canWrite && offerLinesAreEditable(offer.status) ? (
            <OfferPositionsImport offerId={offer.id} existingCount={items.length} />
          ) : null
        }
        onAdd={(input) => addOfferLineItemAction(offer.id, input)}
        onUpdate={(itemId, input) => updateOfferLineItemAction(offer.id, itemId, input)}
        onDelete={(itemId) => deleteOfferLineItemAction(offer.id, itemId)}
        onReorder={(ids) => reorderLineItemsAction("offer", offer.id, ids)}
        onDeleteAll={() => deleteAllOfferLineItemsAction(offer.id)}
      />

      <FinanceDocumentTextField
        kind="offer"
        documentId={offer.id}
        part="closing"
        value={texts.closing}
        templates={textTemplates.filter((tpl) => tpl.part === "closing")}
        canEdit={canWrite && offerLinesAreEditable(offer.status)}
      />

      {orderSplit && (orderSplit.orders.length > 0 || ["sent", "negotiation", "accepted"].includes(offer.status)) ? (
        <OfferOrderConfirmations
          offerId={offer.id}
          offerNumber={offer.offer_number}
          rows={orderSplit.rows}
          orders={orderSplit.orders}
          canWrite={canWrite}
          money={(minor) => fmt.currency(minor, offer.currency_code)}
          date={(iso) => (iso ? fmt.date(iso) : "")}
        />
      ) : null}
      <OfferRejectConfirmDialog
        open={rejectConfirmOpen}
        offerNumber={offer.offer_number}
        busy={submitting}
        onCancel={() => setRejectConfirmOpen(false)}
        onConfirm={() => void handleReject().finally(() => setRejectConfirmOpen(false))}
      />
      {afterAcceptOpen && orderSplit ? (
        <OfferSplitDialog
          afterAccept
          offerId={offer.id}
          offerNumber={offer.offer_number}
          rows={orderSplit.rows}
          money={(minor) => fmt.currency(minor, offer.currency_code)}
          onClose={() => setAfterAcceptOpen(false)}
        />
      ) : null}

      {splitOpen && orderSplit ? (
        <OfferSplitDialog
          offerId={offer.id}
          offerNumber={offer.offer_number}
          rows={orderSplit.rows}
          money={(minor) => fmt.currency(minor, offer.currency_code)}
          onClose={() => setSplitOpen(false)}
        />
      ) : null}
      </DocumentPageShell>
    </FinancePartyListDialogHost>
  );
}
