"use client";

import { useT } from "@/i18n/useT";
import type { CompanyBankAccount } from "@/lib/company/company-bank-account-types";

function scopeOf(a: CompanyBankAccount): "company" | "legal_entity" | "location" {
  return a.scope === "company" || a.scope === "legal_entity" || a.scope === "location"
    ? a.scope
    : "company";
}

function scopeI18nKey(s: "company" | "legal_entity" | "location"): string {
  return s === "legal_entity" ? "company.banking.scope.legalEntity" : `company.banking.scope.${s}`;
}

/** Masks IBAN to show last 4 chars (e.g. …1300). */
function maskIban(iban: string): string {
  if (!iban || iban.length < 4) return "—";
  return `…${iban.slice(-4)}`;
}

export type CompanyBankSelectorProps = {
  accounts: CompanyBankAccount[];
  value: string | null;
  onChange: (id: string | null) => void;
  disabled?: boolean;
  /** Exclude inactive from selection (resolver forbids inactive explicit selection). */
  excludeInactive?: boolean;
  id?: string;
  /** Zugänglicher Name; Standard „Bankverbindung“ (WCAG 4.1.2). */
  ariaLabel?: string;
};

/** UIR-01: Reusable selector for canonical company bank accounts. */
export function CompanyBankSelector({
  accounts,
  value,
  onChange,
  disabled,
  excludeInactive = true,
  id,
  ariaLabel,
}: CompanyBankSelectorProps) {
  const t = useT();

  const groups = (() => {
    const byScope = { company: [] as CompanyBankAccount[], legal_entity: [] as CompanyBankAccount[], location: [] as CompanyBankAccount[] };
    for (const a of accounts) {
      const scope = scopeOf(a);
      byScope[scope].push(a);
    }
    return byScope;
  })();

  const selectable = excludeInactive ? accounts.filter((a) => a.isActive) : accounts;

  return (
    <select
      id={id}
      aria-label={ariaLabel ?? t("company.bank.selector.label")}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
      disabled={disabled}
      className="h-8 min-h-8 min-w-[16rem] rounded-lg border border-input !border-[color:var(--input)] bg-transparent px-2.5 py-1 text-sm dark:bg-input/30"
    >
      <option value="">{t("company.bank.selector.placeholder")}</option>
      {(["company", "legal_entity", "location"] as const).map((scope) => {
        const list = groups[scope];
        if (list.length === 0) return null;
        const scopeLabel = t(scopeI18nKey(scope));
        return (
          <optgroup key={scope} label={scopeLabel}>
            {list.map((a) => {
              const canSelect = excludeInactive ? a.isActive : true;
              const masked = maskIban(a.iban);
              const badges: string[] = [];
              if (a.isPrimaryCompany) badges.push(t("company.banking.badges.primaryCompanyShort"));
              if (a.isPrimaryLegalEntity) badges.push(t("company.banking.badges.primaryLegalEntityShort"));
              if (a.isPrimaryLocation) badges.push(t("company.banking.badges.primaryLocationShort"));
              if (!a.isActive) badges.push(t("company.banking.badges.inactive"));
              const suffix = [masked, ...badges].filter(Boolean).join(" • ");
              return (
                <option
                  key={a.id}
                  value={canSelect ? a.id : ""}
                  disabled={!canSelect}
                >
                  {a.accountLabel}
                  {suffix ? ` — ${suffix}` : ""}
                </option>
              );
            })}
          </optgroup>
        );
      })}
    </select>
  );
}
