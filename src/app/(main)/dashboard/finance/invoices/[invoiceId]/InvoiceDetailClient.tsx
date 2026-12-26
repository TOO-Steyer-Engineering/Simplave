"use client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/useT";
import { EffectiveBankAccountCard } from "@/components/company/EffectiveBankAccountCard";
import { CompanyBankSelector } from "@/components/company/CompanyBankSelector";
import { isBankContextEditable } from "@/lib/company/bank-context-locking";
import type { CompanyBankAccount } from "@/lib/company/company-bank-account-types";
import { pickCorrespondentForCurrency } from "@/lib/company/company-bank-correspondent";
import type { CompanyBankCorrespondentSnapshot } from "@/lib/company/company-bank-correspondent";
import { updateInvoiceLocation, updateInvoiceBankAccount, addInvoiceItem, updateInvoiceItem, removeInvoiceItem } from "../actions";
import { EntityNotesPanel } from "@/components/notes/EntityNotesPanel";
import { FinanceDocumentSubjectField } from "@/components/finance/FinanceDocumentSubjectField";
import { FinanceCoreLineItemsEditor } from "@/components/finance/FinanceCoreLineItemsEditor";
import { invoiceLinesAreEditable } from "@/lib/finance/finance-line-item-totals";
import type { EffectiveRegionalSettings } from "@/lib/regional";

type EffectiveBankProp =
  | { resolved: NonNullable<React.ComponentProps<typeof EffectiveBankAccountCard>["resolved"]>; snapshotFrozen?: boolean }
  | { resolved: null };

type InvoiceItemRow = {
  id: string;
  description: string;
  quantity: number;
  unit_price: number;
  unit_price_cents: number | null;
  amount: number;
  line_subtotal_cents: number | null;
  tax_rate_bps?: number | null;
  sort_order: number;
};

type Props = {
  invoice: unknown;
  items: InvoiceItemRow[];
  customerId: string;
  customerName: string;
  canWrite: boolean;
  canManage: boolean;
  locations: Array<{ id: string; name: string }>;
  bankAccounts?: CompanyBankAccount[];
  effectiveBank?: EffectiveBankProp;
  effectiveBankAccountId?: string | null;
  correspondentsByAccountId?: Record<string, CompanyBankCorrespondentSnapshot[]>;
  regionalSettings: EffectiveRegionalSettings;
  documentMeta: {
    legalEntityName: string | null;
    legalEntitySource: string;
    snapshotPresent: boolean;
    revisionNumber: number;
    isCurrentRevision: boolean;
    parentDocumentId: string | null;
    sentAt: string | null;
    createdAt: string;
    recipientEmail: string | null;
    mailModeEnabled: boolean;
    hasActiveMailIdentity: boolean;
  };
};

export function InvoiceDetailClient({
  invoice,
  items,
  customerName,
  canWrite,
  locations,
  bankAccounts = [],
  effectiveBank,
  effectiveBankAccountId = null,
  correspondentsByAccountId = {},
  regionalSettings,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const inv = invoice as {
    invoice_number?: string | null;
    subject?: string | null;
    status?: string;
    location_id?: string | null;
    bank_account_id?: string | null;
    id?: string;
    currency_code?: string;
    subtotal_cents?: number | null;
    subtotal?: number | null;
  };
  const isBankEditable = isBankContextEditable("invoice_pdf", inv.status ?? "draft");
  const [selectedLocationId, setSelectedLocationId] = useState<string>(inv.location_id ?? "");
  const [selectedBankId, setSelectedBankId] = useState<string | null>(inv.bank_account_id ?? null);

  useEffect(() => {
    setSelectedLocationId(inv.location_id ?? "");
  }, [inv.location_id]);

  useEffect(() => {
    setSelectedBankId(inv.bank_account_id ?? null);
  }, [inv.bank_account_id]);

  const displayedBankAccountId = selectedBankId ?? effectiveBankAccountId ?? null;
  const correspondent = pickCorrespondentForCurrency(
    displayedBankAccountId ? (correspondentsByAccountId[displayedBankAccountId] ?? []) : [],
    inv.currency_code,
  );

  function applyLocation() {
    const invoiceId = inv.id;
    if (!invoiceId) return;
    startTransition(async () => {
      const res = await updateInvoiceLocation({
        invoice_id: invoiceId,
        location_id: selectedLocationId.trim() || null,
      });
      if (!res.ok) {
        const msg = res.error?.startsWith?.("company.") ? t(res.error) : res.error;
        window.alert(msg);
        return;
      }
      router.refresh();
    });
  }

  function applyBankAccount() {
    const invoiceId = inv.id;
    if (!invoiceId) return;
    startTransition(async () => {
      const res = await updateInvoiceBankAccount({
        invoice_id: invoiceId,
        bank_account_id: selectedBankId?.trim() || null,
      });
      if (!res.ok) {
        const msg = res.error?.startsWith?.("company.") ? t(res.error) : res.error;
        window.alert(msg);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-4 rounded-[5px] border bg-transparent p-4">
      <p className="text-sm text-[var(--shell-text-secondary)]">
        {t("finance.invoices.detail.title")}: {inv.invoice_number ?? "—"} • {customerName} •{" "}
        {inv.status ?? "—"}
      </p>
      {inv.id ? (
        <FinanceDocumentSubjectField
          kind="invoice"
          id={inv.id}
          initialSubject={inv.subject ?? null}
          canWrite={canWrite}
        />
      ) : null}

      {inv.id ? (
        <FinanceCoreLineItemsEditor
          items={items.map((item) => ({
            id: item.id,
            position: item.sort_order,
            description: item.description,
            quantity: Number(item.quantity),
            unit: null,
            unitPriceMinor: item.unit_price_cents ?? Math.round(Number(item.unit_price) * 100),
            netMinor: item.line_subtotal_cents ?? Math.round(Number(item.amount) * 100),
            taxRateBps: item.tax_rate_bps ?? 0,
          }))}
          taxRef={{ kind: "legacy_invoice", id: inv.id }}
          currencyCode={inv.currency_code ?? "EUR"}
          headerNetMinor={
            inv.subtotal_cents ?? Math.round(Number(inv.subtotal ?? 0) * 100)
          }
          canEdit={canWrite && invoiceLinesAreEditable(inv.status ?? "draft")}
          regionalSettings={regionalSettings}
          onAdd={async (input) => {
            try {
              await addInvoiceItem({
                invoice_id: inv.id!,
                description: input.description,
                quantity: input.quantity,
                unit_price: input.unitPriceNet,
                ...(input.taxRateBps != null ? { tax_rate_bps: input.taxRateBps } : {}),
              });
              return { ok: true };
            } catch (err) {
              return { ok: false, error: err instanceof Error ? err.message : "insert_failed" };
            }
          }}
          onUpdate={async (itemId, input) => {
            try {
              await updateInvoiceItem({
                item_id: itemId,
                invoice_id: inv.id!,
                description: input.description,
                quantity: input.quantity,
                unit_price: input.unitPriceNet,
                ...(input.taxRateBps != null ? { tax_rate_bps: input.taxRateBps } : {}),
              });
              return { ok: true };
            } catch (err) {
              return { ok: false, error: err instanceof Error ? err.message : "update_failed" };
            }
          }}
          onDelete={async (itemId) => {
            try {
              await removeInvoiceItem({ item_id: itemId, invoice_id: inv.id! });
              return { ok: true };
            } catch (err) {
              return { ok: false, error: err instanceof Error ? err.message : "delete_failed" };
            }
          }}
        />
      ) : null}

      {effectiveBank ? (
        <div className="mt-4">
          <EffectiveBankAccountCard
            resolved={effectiveBank.resolved}
            snapshotFrozen={effectiveBank.resolved != null ? (effectiveBank as { snapshotFrozen?: boolean }).snapshotFrozen : undefined}
            correspondent={correspondent}
            documentCurrency={inv.currency_code}
          />
        </div>
      ) : null}

      {canWrite && isBankEditable ? (
        <div className="space-y-4 border-t border-[var(--shell-border-subtle)] pt-4">
          {bankAccounts.length > 0 ? (
            <div>
              <label className="block text-sm font-medium text-[var(--shell-text-primary)]">
                {t("company.bank.selector.label")}
              </label>
              <p className="mt-0.5 text-xs text-[var(--shell-text-muted)]">{t("company.bank.selector.hint")}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <CompanyBankSelector
                  accounts={bankAccounts}
                  value={selectedBankId}
                  onChange={setSelectedBankId}
                  disabled={pending}
                  excludeInactive
                />
                <Button variant="default" size="default" type="button" disabled={pending} onClick={applyBankAccount}>
                  {pending ? t("finance.invoices.bank.saving") : t("finance.invoices.bank.save")}
                </Button>
              </div>
            </div>
          ) : null}
          <div>
            <label className="block text-sm font-medium text-[var(--shell-text-primary)]">
              {t("finance.invoices.location.label")}
            </label>
          <p className="mt-0.5 text-xs text-[var(--shell-text-muted)]">{t("finance.invoices.location.hint")}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <NativeSelect
              className="min-w-[12rem]"
              value={selectedLocationId}
              onChange={(e) => setSelectedLocationId(e.target.value)}
            >
              <option value="">{t("finance.invoices.location.noneOption")}</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </NativeSelect>
            <Button variant="default" size="default" type="button" disabled={pending} onClick={applyLocation}>
              {pending ? t("finance.invoices.location.saving") : t("finance.invoices.location.save")}
            </Button>
          </div>
          </div>
        </div>
      ) : null}

      {inv.id ? <EntityNotesPanel entityType="invoice" entityId={inv.id} /> : null}
    </div>
  );
}
