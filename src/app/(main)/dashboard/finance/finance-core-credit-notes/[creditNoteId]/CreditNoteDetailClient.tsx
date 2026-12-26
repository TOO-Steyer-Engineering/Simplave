"use client";

import type { ComponentProps } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { EffectiveBankAccountCard } from "@/components/company/EffectiveBankAccountCard";
import { regionalFormatters, type EffectiveRegionalSettings } from "@/lib/regional";
import { DocumentMetaSummary } from "@/components/company/DocumentMetaSummary";
import { DocumentStatusConsequences } from "@/components/company/DocumentStatusConsequences";
import { DocumentAuditTimeline, buildTimelineEvents } from "@/components/company/DocumentAuditTimeline";
import { FinanceDocumentWorkbenchActions } from "@/components/finance/FinanceDocumentWorkbenchActions";
import { financeDocumentHref } from "@/lib/finance/finance-document-href";

type EffectiveBankProp =
  | { resolved: NonNullable<ComponentProps<typeof EffectiveBankAccountCard>["resolved"]>; snapshotFrozen?: boolean }
  | { resolved: null };

type CreditNoteRow = {
  id: string;
  credit_note_number: string;
  status: string;
  issue_date: string;
  currency_code: string;
  total_net_minor: number;
  total_gross_minor: number;
  invoice_id: string | null;
  reason: string | null;
  notes_internal: string | null;
  legal_entity_id: string | null;
  company_snapshot: unknown;
  created_at: string;
  customers: { id: string; name: string } | null;
};

type Props = {
  creditNote: CreditNoteRow;
  canWrite: boolean;
  canManage: boolean;
  regionalSettings: EffectiveRegionalSettings;
  effectiveBank?: EffectiveBankProp;
};

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-[var(--color-neutral-100)] text-[var(--shell-text-primary)]",
  finalized: "ui-status ui-status--ok",
  void: "ui-status ui-status--bad",
};

export function CreditNoteDetailClient({ creditNote, canWrite, canManage, regionalSettings, effectiveBank }: Props) {
  const { t } = useI18n();
  const fmt = regionalFormatters(regionalSettings);

  const timelineEvents = buildTimelineEvents({
    createdAt: creditNote.created_at,
    status: creditNote.status,
    sentAt: null,
    snapshotPresent: !!creditNote.company_snapshot,
    revisionNumber: 1,
    parentDocumentId: null,
    legalEntityName: null,
  });

  return (
    <div className="space-y-6">
      <section className="rounded-[5px] border bg-[var(--shell-card-bg)] p-6">
        <div className="flex items-start justify-between">
          <div>
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_STYLES[creditNote.status] ?? "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]"}`}>
              {t(`financeCreditNotes.status.${creditNote.status}`)}
            </span>
            <div className="mt-3 flex flex-wrap gap-2">
              <FinanceDocumentWorkbenchActions
                kind="credit_note"
                documentId={creditNote.id}
                status={creditNote.status}
                canWrite={canWrite}
              />
            </div>
            <div className="mt-3 grid gap-4 text-sm md:grid-cols-2">
              <div>
                <span className="text-[var(--shell-text-muted)]">{t("financeCreditNotes.creditNoteNumber")}:</span>{" "}
                <span className="font-mono font-medium">{creditNote.credit_note_number}</span>
              </div>
              <div>
                <span className="text-[var(--shell-text-muted)]">{t("nav.customers")}:</span>{" "}
                {creditNote.customers?.name ?? "—"}
              </div>
              <div>
                <span className="text-[var(--shell-text-muted)]">{t("financeCreditNotes.issueDate")}:</span>{" "}
                {fmt.date(creditNote.issue_date)}
              </div>
              <div>
                <span className="text-[var(--shell-text-muted)]">{t("finance.net")}:</span>{" "}
                <span className="font-mono">{fmt.currency(creditNote.total_net_minor, creditNote.currency_code)}</span>
              </div>
              <div>
                <span className="text-[var(--shell-text-muted)]">{t("finance.gross")}:</span>{" "}
                <span className="font-mono">{fmt.currency(creditNote.total_gross_minor, creditNote.currency_code)}</span>
              </div>
              {creditNote.invoice_id && (
                <div>
                  <span className="text-[var(--shell-text-muted)]">{t("financeCreditNotes.originalInvoice")}:</span>{" "}
                  <a href={financeDocumentHref("invoice", creditNote.invoice_id)} className="ui-link text-xs">
                    {t("common.details")}
                  </a>
                </div>
              )}
              {creditNote.reason && (
                <div className="md:col-span-2">
                  <span className="text-[var(--shell-text-muted)]">{t("financeCreditNotes.reason")}:</span>{" "}
                  {creditNote.reason}
                </div>
              )}
            </div>
          </div>
        </div>
        {creditNote.notes_internal && (
          <div className="mt-4 rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-3 text-sm text-[var(--shell-text-secondary)]">
            {creditNote.notes_internal}
          </div>
        )}
        {effectiveBank ? (
          <div className="mt-4">
            <EffectiveBankAccountCard
              resolved={effectiveBank.resolved}
              snapshotFrozen={effectiveBank.resolved != null ? (effectiveBank as { snapshotFrozen?: boolean }).snapshotFrozen : undefined}
            />
          </div>
        ) : null}
      </section>

      <DocumentMetaSummary
        documentType="credit_note"
        status={creditNote.status}
        legalEntityName={null}
        legalEntitySource="none"
        snapshotPresent={!!creditNote.company_snapshot}
      />

      <DocumentStatusConsequences
        documentType="credit_note"
        currentStatus={creditNote.status as import("@/lib/company/document-lifecycle").DocumentLifecycleStage}
        targetStatus={creditNote.status as import("@/lib/company/document-lifecycle").DocumentLifecycleStage}
      />

      <section className="rounded-[5px] border bg-[var(--shell-card-bg)] p-6">
        <h2 className="mb-4 font-medium">{t("company.timeline.title")}</h2>
        <DocumentAuditTimeline events={timelineEvents} />
      </section>
    </div>
  );
}
