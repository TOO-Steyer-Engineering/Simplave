"use client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/useT";
import { CurrencyCombobox, useDefaultCurrencyCode } from "@/components/system/CurrencyCombobox";
import { CompanyBankSelector } from "@/components/company/CompanyBankSelector";
import type { CompanyBankAccount } from "@/lib/company/company-bank-account-types";
import { NativeSelect } from "@/components/ui/native-select";
import { EXPORT_PROFILE_CODES, type ExportProfileCode } from "@/lib/company/company-bank-capabilities-types";

const EXPORT_PROFILE_LABEL_KEYS: Record<ExportProfileCode, string> = {
  camptix_standard: "company.banking.capabilities.exportProfileCamptixStandard",
  camptix_b2b: "company.banking.capabilities.exportProfileCamptixB2b",
  camptix_custom: "company.banking.capabilities.exportProfileCamptixCustom",
  manual: "company.banking.capabilities.manual",
};

type Props = {
  accounts: CompanyBankAccount[];
};

export function CreateVendorPaymentRunForm({ accounts }: Props) {
  const t = useT();
  const router = useRouter();
  const [bankAccountId, setBankAccountId] = useState<string | null>(null);
  const [exportProfileCode, setExportProfileCode] = useState("");
  const defaultCurrency = useDefaultCurrencyCode();
  const [currencyCode, setCurrencyCode] = useState(defaultCurrency);
  const [executionDate, setExecutionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bankAccountId) return;
    setLoading(true);
    const formData = new FormData();
    formData.set("bank_account_id", bankAccountId);
    formData.set("export_profile_code", exportProfileCode);
    formData.set("currency_code", currencyCode);
    formData.set("execution_date", executionDate);
    formData.set("notes", notes);
    const { createVendorPaymentRunAction } = await import("../actions");
    await createVendorPaymentRunAction(formData);
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-[var(--shell-text-primary)]">
          {t("financeVendorPaymentRun.bankAccount")} *
        </label>
        {accounts.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--status-warn-fg)]">
            Kein für Lieferantenzahlungen freigegebenes Konto vorhanden. Bitte zuerst unter Firmen &rarr; Banking konfigurieren.
          </p>
        ) : (
          <div className="mt-2">
            <CompanyBankSelector
              accounts={accounts}
              value={bankAccountId}
              onChange={setBankAccountId}
              excludeInactive
            />
          </div>
        )}
      </div>

      <div>
        <label htmlFor="vendor-payment-run-export-profile" className="block text-sm font-medium text-[var(--shell-text-primary)]">
          {t("financeVendorPaymentRun.exportProfile")}
        </label>
        {/* Nur erlaubte Codes anbieten; Freitext ließ ungültige Werte wie "sepa_ct" zu. */}
        <NativeSelect
          id="vendor-payment-run-export-profile"
          className="mt-1"
          value={exportProfileCode}
          onChange={(e) => setExportProfileCode(e.target.value)}
        >
          <option value="">{t("company.banking.capabilities.noExportProfile")}</option>
          {EXPORT_PROFILE_CODES.map((code) => (
            <option key={code} value={code}>
              {t(EXPORT_PROFILE_LABEL_KEYS[code])}
            </option>
          ))}
        </NativeSelect>
      </div>

      <div>
        <label className="block text-sm font-medium text-[var(--shell-text-primary)]">
          {t("financeVendorPaymentRun.currency")}
        </label>
        <CurrencyCombobox
          value={currencyCode}
          onChange={setCurrencyCode}
          className="mt-1 h-9 w-full"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-[var(--shell-text-primary)]">
          {t("financeVendorPaymentRun.executionDate")}
        </label>
        <DatePicker
          value={executionDate}
          onChange={setExecutionDate}
          aria-label={t("financeVendorPaymentRun.executionDate")}
          className="mt-1"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-[var(--shell-text-primary)]">
          Notizen
        </label>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-2 py-1.5 text-sm"
        />
      </div>

      <div className="flex gap-3">
        <Button variant="default" size="sm" type="submit" disabled={loading || !bankAccountId || accounts.length === 0}>
          {loading ? "…" : t("financeVendorPaymentRun.newRun")}
        </Button>
      </div>
    </form>
  );
}
