"use client";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

import { useT } from "@/i18n/useT";
import type { ReconciliationRunSummary, VendorPaymentRunReconciliationEvent } from "@/lib/company/vendor-payment-run-reconciliation-types";
import {
  addVendorPaymentRunSubmissionConfirmationAction,
  addVendorPaymentRunItemOutcomeAction,
  addVendorPaymentRunReconciliationEventAction,
} from "../actions";

type Props = {
  runId: string;
  summary: ReconciliationRunSummary;
  itemLabels: Record<string, string>;
  canEdit: boolean;
};

type Translator = ReturnType<typeof useT>;

function eventTypeLabel(t: Translator, eventType: string) {
  const key = `financeVendorPaymentRun.reconciliationEventTypes.${eventType}`;
  const translated = t(key);
  return translated === key ? eventType : translated;
}

function sourceTypeLabel(t: Translator, sourceType: string) {
  const key = `financeVendorPaymentRun.reconciliationSourceTypes.${sourceType}`;
  const translated = t(key);
  return translated === key ? sourceType : translated;
}

function itemOutcomeLabel(t: Translator, outcome: string) {
  if (outcome === "unreconciled") return t("financeVendorPaymentRun.reconciliationStatusOpen");
  const map: Record<string, string> = {
    confirmed: "financeVendorPaymentRun.reconciliationItemConfirmed",
    failed: "financeVendorPaymentRun.reconciliationItemFailed",
    rejected: "financeVendorPaymentRun.reconciliationItemRejected",
    returned: "financeVendorPaymentRun.reconciliationItemReturned",
  };
  const key = map[outcome];
  return key ? t(key) : outcome;
}

export function ReconciliationPanel({
  runId,
  summary,
  itemLabels,
  canEdit,
}: Props) {
  const t = useT();

  return (
    <div className="ui-section p-4 space-y-4">
      <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
        {t("financeVendorPaymentRun.reconciliationPanel")}
      </h3>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5 text-sm">
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-2">
          <span className="text-xs text-[var(--shell-text-muted)]">{t("financeVendorPaymentRun.reconciliationStatus")}</span>
          <p className="font-medium mt-1">
            {summary.hasSubmissionConfirmation
              ? t("financeVendorPaymentRun.reconciliationSubmissionConfirmed")
              : t("financeVendorPaymentRun.reconciliationStatusOpen")}
            {summary.lastSubmissionConfirmationAt && (
              <span className="block text-xs text-[var(--shell-text-muted)] mt-0.5">
                {new Date(summary.lastSubmissionConfirmationAt).toLocaleString()}
              </span>
            )}
          </p>
        </div>
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-2">
          <span className="text-xs text-[var(--shell-text-muted)]">{t("financeVendorPaymentRun.reconciliationCounts")}</span>
          <p className="mt-1 text-xs">
            <span className="text-[var(--status-ok-fg)]">
              {t("financeVendorPaymentRun.reconciliationCountConfirmed", { count: summary.confirmedCount })}
            </span>
            {" · "}
            <span className="text-[var(--status-bad-fg)]">
              {t("financeVendorPaymentRun.reconciliationCountFailed", { count: summary.failedCount })}
            </span>
            {" · "}
            <span className="text-[var(--status-warn-fg)]">
              {t("financeVendorPaymentRun.reconciliationCountRejected", { count: summary.rejectedCount })}
            </span>
            {" · "}
            <span className="text-[var(--status-bad-fg)]">
              {t("financeVendorPaymentRun.reconciliationCountReturned", { count: summary.returnedCount })}
            </span>
            {" · "}
            <span className="text-[var(--shell-text-secondary)]">
              {t("financeVendorPaymentRun.reconciliationCountUnreconciled", { count: summary.unreconciledCount })}
            </span>
          </p>
        </div>
      </div>

      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <SubmissionConfirmationForm runId={runId} t={t} />
          <ReconciliationNoteForm runId={runId} t={t} />
        </div>
      )}

      {summary.events.length > 0 && (
        <div>
          <h4 className="text-xs font-medium text-[var(--shell-text-secondary)] mb-2">
            {t("financeVendorPaymentRun.reconciliationEvents")}
          </h4>
          <div className="max-h-48 overflow-y-auto rounded-[5px] border border-[var(--shell-border-subtle)]">
            <table className="w-full text-xs">
              <thead className="bg-[var(--color-neutral-100)]">
                <tr>
                  <th className="px-2 py-1.5 text-left">{t("financeVendorPaymentRun.reconciliationColTime")}</th>
                  <th className="px-2 py-1.5 text-left">{t("financeVendorPaymentRun.reconciliationColType")}</th>
                  <th className="px-2 py-1.5 text-left">{t("financeVendorPaymentRun.reconciliationColSource")}</th>
                  <th className="px-2 py-1.5 text-left">{t("financeVendorPaymentRun.reconciliationColPosition")}</th>
                  <th className="px-2 py-1.5 text-left">{t("financeVendorPaymentRun.reconciliationColReferenceNote")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--shell-border-subtle)]">
                {[...summary.events].reverse().map((ev) => (
                  <EventRow key={ev.id} event={ev} itemLabels={itemLabels} t={t} />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {summary.items.some((i) => i.lastOutcome !== "unreconciled" || i.events.length > 0) && (
        <div>
          <h4 className="text-xs font-medium text-[var(--shell-text-secondary)] mb-2">
            {t("financeVendorPaymentRun.reconciliationItemReconciliationTitle")}
          </h4>
          <div className="overflow-x-auto rounded-[5px] border border-[var(--shell-border-subtle)]">
            <table className="w-full text-xs">
              <thead className="bg-[var(--color-neutral-100)]">
                <tr>
                  <th className="px-2 py-1.5 text-left">{t("financeVendorPaymentRun.reconciliationColPosition")}</th>
                  <th className="px-2 py-1.5 text-left">{t("financeVendorPaymentRun.reconciliationColLastOutcome")}</th>
                  <th className="px-2 py-1.5 text-left">{t("financeVendorPaymentRun.reconciliationColTimestamp")}</th>
                  {canEdit && <th className="px-2 py-1.5 text-left">{t("financeVendorPaymentRun.reconciliationColAction")}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--shell-border-subtle)]">
                {summary.items.map((s) => (
                  <ItemReconciliationRow
                    key={s.itemId}
                    itemId={s.itemId}
                    label={itemLabels[s.itemId] ?? s.itemId.slice(0, 8)}
                    lastOutcome={s.lastOutcome}
                    lastEventAt={s.lastEventAt}
                    runId={runId}
                    canEdit={canEdit}
                    t={t}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function EventRow({
  event,
  itemLabels,
  t,
}: {
  event: VendorPaymentRunReconciliationEvent;
  itemLabels: Record<string, string>;
  t: Translator;
}) {
  return (
    <tr>
      <td className="px-2 py-1.5 whitespace-nowrap">
        {event.createdAt ? new Date(event.createdAt).toLocaleString() : "—"}
      </td>
      <td className="px-2 py-1.5">{eventTypeLabel(t, event.eventType)}</td>
      <td className="px-2 py-1.5">{sourceTypeLabel(t, event.sourceType)}</td>
      <td className="px-2 py-1.5">
        {event.runItemId ? itemLabels[event.runItemId] ?? event.runItemId.slice(0, 8) : "—"}
      </td>
      <td className="px-2 py-1.5">
        {event.bankReference || event.externalReference || event.note || "—"}
      </td>
    </tr>
  );
}

function ItemReconciliationRow({
  itemId,
  label,
  lastOutcome,
  lastEventAt,
  runId,
  canEdit,
  t,
}: {
  itemId: string;
  label: string;
  lastOutcome: string;
  lastEventAt: string | null;
  runId: string;
  canEdit: boolean;
  t: Translator;
}) {
  return (
    <tr>
      <td className="px-2 py-1.5">{label}</td>
      <td className="px-2 py-1.5">
        <span className={`rounded px-1.5 py-0.5 text-xs ${
          lastOutcome === "confirmed" ? "bg-[var(--status-ok-bg)]" :
          lastOutcome === "failed" ? "bg-[var(--status-bad-bg)]" :
          lastOutcome === "rejected" ? "bg-[var(--status-warn-bg)]" :
          lastOutcome === "returned" ? "bg-[var(--status-bad-bg)]" :
          "bg-[var(--color-neutral-100)]"
        }`}>
          {itemOutcomeLabel(t, lastOutcome)}
        </span>
      </td>
      <td className="px-2 py-1.5">
        {lastEventAt ? new Date(lastEventAt).toLocaleString() : "—"}
      </td>
      {canEdit && (
        <td className="px-2 py-1.5">
          <ItemOutcomeForm runId={runId} itemId={itemId} t={t} />
        </td>
      )}
    </tr>
  );
}

function SubmissionConfirmationForm({ runId, t }: { runId: string; t: Translator }) {
  return (
    <form action={addVendorPaymentRunSubmissionConfirmationAction.bind(null, runId)} className="inline-flex flex-wrap items-center gap-2">
      <Input
        type="text"
        name="external_reference"
        placeholder={t("financeVendorPaymentRun.reconciliationExternalReference")} className="w-36 text-xs"
       />
      <Input
        type="text"
        name="bank_reference"
        placeholder={t("financeVendorPaymentRun.reconciliationBankReference")} className="w-32 text-xs"
       />
      <Input
        type="text"
        name="note"
        placeholder={t("financeVendorPaymentRun.reconciliationSubmissionConfirmationNote")} className="w-40 text-xs"
       />
      <button
        type="submit"
        className="rounded-[5px] border border-[var(--shell-border-strong)] bg-[var(--color-neutral-100)] px-3 py-1.5 text-xs font-medium text-[var(--shell-text-primary)]"
      >
        {t("financeVendorPaymentRun.reconciliationAddSubmissionConfirmation")}
      </button>
    </form>
  );
}

function ReconciliationNoteForm({ runId, t }: { runId: string; t: Translator }) {
  return (
    <form action={addVendorPaymentRunReconciliationEventAction.bind(null, runId)} className="inline-flex flex-wrap items-center gap-2">
      <input type="hidden" name="source_type" value="manual" />
      <input type="hidden" name="event_type" value="reconciliation_note" />
      <Input
        type="text"
        name="note"
        required
        placeholder={t("financeVendorPaymentRun.reconciliationAddNote")} className="w-48 text-xs"
       />
      <button
        type="submit"
        className="rounded-[5px] border border-input bg-[var(--color-neutral-100)] px-3 py-1.5 text-xs font-medium dark:text-gray-200"
      >
        {t("financeVendorPaymentRun.reconciliationAddNote")}
      </button>
    </form>
  );
}

function ItemOutcomeForm({
  runId,
  itemId,
  t,
}: {
  runId: string;
  itemId: string;
  t: Translator;
}) {
  return (
    <form action={addVendorPaymentRunItemOutcomeAction.bind(null, runId, itemId)} className="inline-flex flex-wrap items-center gap-1">
      <NativeSelect
        name="event_type"
        required
      >
        <option value="">—</option>
        <option value="booking_confirmed">{t("financeVendorPaymentRun.reconciliationItemConfirmed")}</option>
        <option value="booking_failed">{t("financeVendorPaymentRun.reconciliationItemFailed")}</option>
        <option value="booking_rejected">{t("financeVendorPaymentRun.reconciliationItemRejected")}</option>
        <option value="booking_returned">{t("financeVendorPaymentRun.reconciliationItemReturned")}</option>
      </NativeSelect>
      <Input
        type="text"
        name="note"
        placeholder={t("financeVendorPaymentRun.reconciliationNote")} className="w-24 text-xs"
       />
      <button
        type="submit"
        className="ui-status ui-status--info"
      >
        {t("financeVendorPaymentRun.reconciliationAddItemOutcome")}
      </button>
    </form>
  );
}
