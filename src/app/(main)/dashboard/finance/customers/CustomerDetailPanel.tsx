"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  PartyAddressesSection,
  PartyBankAccountsSection,
  PartyContactsSection,
} from "@/components/finance/party/PartyMasterDataSections";
import {
  FinanceContactEmailLink,
  FinanceContactPhoneLink,
  FinanceContactWebsiteLink,
} from "@/components/finance/FinanceContactFieldLinks";
import { FinanceContactIconLinks } from "@/components/finance/FinancePartyListCells";
import { EntityNotesPanel } from "@/components/notes/EntityNotesPanel";
import { CountryCombobox } from "@/components/system/CountryCombobox";
import { CurrencyCombobox } from "@/components/system/CurrencyCombobox";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { LOCALE_LABEL_KEYS } from "@/i18n/localeLabels";
import { normalizeTenantDefaultLocaleForSelect } from "@/i18n/normalizeTenantDefaultLocale";
import { useT } from "@/i18n/useT";
import type { CustomerDetailPayload } from "@/lib/finance/load-customer-detail.server";
import type { CustomerDetailTab } from "@/lib/finance/partners-customers-hub-url";
import { FINANCE_PARTY_STATUS_VALUES } from "@/lib/finance/finance-party-list-client-query";
import { partyAddressListFormToInputs } from "@/lib/finance/party-address";
import {
  overridesForCountry,
  resolveEffectiveTaxIdProfile,
} from "@/lib/finance/party-tax-id-profile";
import { Routes } from "@/lib/routes";
import { updateCustomer } from "./actions";
import {
  CUSTOMER_HUB_PANEL_HEAD_CLASS,
  CustomerDetailContextTabs,
} from "./CustomerDetailContextTabs";

const CORE_FORM_ID = "partners-customer-detail-core";
const LOCALE_CODES = Object.keys(LOCALE_LABEL_KEYS);

function normalizePartyLanguageCode(raw: string | null | undefined): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  return normalizeTenantDefaultLocaleForSelect(trimmed);
}

type CoreDraft = {
  name: string;
  legal_name: string;
  customer_number: string;
  tax_domicile_country_code: string;
  tax_id_1: string;
  tax_id_2: string;
  tax_id_3: string;
  tax_id_4: string;
  payment_terms: string;
  default_currency_code: string;
  default_language_code: string;
  status: "active" | "inactive" | "blocked";
  email: string;
  phone: string;
  website: string;
  customFieldValues: Record<string, string>;
};

function coreDraftFromPayload(data: CustomerDetailPayload): CoreDraft {
  const c = data.customer;
  const status = FINANCE_PARTY_STATUS_VALUES.includes(
    c.status as (typeof FINANCE_PARTY_STATUS_VALUES)[number],
  )
    ? (c.status as CoreDraft["status"])
    : "active";
  return {
    name: c.name ?? "",
    legal_name: c.legal_name ?? "",
    customer_number: c.customer_number ?? "",
    tax_domicile_country_code: (c.tax_domicile_country_code ?? "").trim().toUpperCase(),
    tax_id_1: c.tax_id_1 ?? c.vat_id ?? "",
    tax_id_2: c.tax_id_2 ?? c.tax_number ?? "",
    tax_id_3: c.tax_id_3 ?? "",
    tax_id_4: c.tax_id_4 ?? "",
    payment_terms: c.payment_terms ?? "",
    default_currency_code: (c.default_currency_code ?? "").trim().toUpperCase(),
    default_language_code: normalizePartyLanguageCode(c.default_language_code),
    status,
    email: c.email ?? "",
    phone: c.phone ?? "",
    website: c.website ?? "",
    customFieldValues: { ...(data.customFieldValues ?? {}) },
  };
}

type Props = {
  data: CustomerDetailPayload | null;
  tab: CustomerDetailTab;
  onTabChange: (tab: CustomerDetailTab) => void;
  onBack?: () => void;
};

export function CustomerDetailPanel({ data, tab, onTabChange, onBack }: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  const baseline = useMemo(
    () => (data ? coreDraftFromPayload(data) : null),
    [data],
  );
  const [draft, setDraft] = useState<CoreDraft | null>(baseline);

  useEffect(() => {
    setDraft(baseline);
    setSaveError(null);
  }, [baseline]);

  if (!data || !draft || !baseline) {
    return (
      <Empty className="h-full border-0">
        <EmptyHeader>
          <EmptyTitle>{t("finance.partners.selectCustomer")}</EmptyTitle>
          <EmptyDescription>{t("finance.partners.selectCustomerHint")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const { customer: c, siteName, editInitial } =
    data;
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
  const showSave = tab === "core";

  const domicileOverrides = overridesForCountry(
    data.taxIdOverrides ?? [],
    draft.tax_domicile_country_code,
  );
  const taxProfile = resolveEffectiveTaxIdProfile(
    draft.tax_domicile_country_code || null,
    domicileOverrides,
  );

  const statusLabels: Record<string, string> = {
    active: t("financeCustomers.status.active"),
    inactive: t("financeCustomers.status.inactive"),
    blocked: t("financeCustomers.status.blocked"),
  };

  function patchDraft<K extends keyof CoreDraft>(key: K, value: CoreDraft[K]) {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  function patchTaxId(slot: 1 | 2 | 3 | 4, value: string) {
    patchDraft(`tax_id_${slot}`, value);
  }

  function patchCustomField(fieldKey: string, value: string) {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            customFieldValues: { ...prev.customFieldValues, [fieldKey]: value },
          }
        : prev,
    );
  }

  function handleSave() {
    if (!draft || !dirty) return;
    setSaveError(null);
    startTransition(async () => {
      try {
        await updateCustomer({
          id: c.id,
          name: draft.name,
          legal_name: draft.legal_name || null,
          customer_number: draft.customer_number || null,
          tax_domicile_country_code: draft.tax_domicile_country_code || null,
          tax_id_1: draft.tax_id_1 || null,
          tax_id_2: draft.tax_id_2 || null,
          tax_id_3: draft.tax_id_3 || null,
          tax_id_4: draft.tax_id_4 || null,
          payment_terms: draft.payment_terms || null,
          default_currency_code: draft.default_currency_code || null,
          default_language_code: draft.default_language_code || null,
          status: draft.status,
          email: draft.email || null,
          phone: draft.phone || null,
          website: draft.website || null,
          site_id: c.site_id,
          addresses: partyAddressListFormToInputs(editInitial.addresses ?? []),
          custom_fields: [],
          customFieldValues: draft.customFieldValues,
        });
        router.refresh();
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : t("common.error"));
      }
    });
  }

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      <header className={CUSTOMER_HUB_PANEL_HEAD_CLASS}>
        {onBack ? (
          <BackButton aria-label={t("common.back")} onClick={onBack} />
        ) : null}
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{draft.name || c.name}</h2>
        {showSave ? (
          <Button
            type="submit"
            form={CORE_FORM_ID}
            size="sm"
            disabled={!dirty || pending}
          >
            {pending ? t("common.saving") : t("common.save")}
          </Button>
        ) : null}
        {(draft.email.trim() || draft.phone.trim() || draft.website.trim()) ? (
          <FinanceContactIconLinks
            email={draft.email}
            phone={draft.phone}
            website={draft.website}
            className="shrink-0"
          />
        ) : null}
      </header>
      {saveError ? (
        <p className="shrink-0 border-b border-[var(--shell-border-subtle)] px-3 py-2 text-sm text-destructive" role="alert">
          {saveError}
        </p>
      ) : null}
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        <div className="mb-4">
          <CustomerDetailContextTabs placement="panel" tab={tab} onTabChange={onTabChange} />
        </div>

        {tab === "core" ? (
          <form
            id={CORE_FORM_ID}
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              handleSave();
            }}
          >
            <div className="ui-section p-4">
              <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">
                    {t("finance.customers.customerNumber")}
                  </span>
                  <Input
                    value={draft.customer_number}
                    onChange={(e) => patchDraft("customer_number", e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">{t("common.name")}</span>
                  <Input
                    required
                    value={draft.name}
                    onChange={(e) => patchDraft("name", e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">
                    {t("financeCustomers.legalName")}
                  </span>
                  <Input
                    value={draft.legal_name}
                    onChange={(e) => patchDraft("legal_name", e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">
                    {t("financeParty.taxDomicile")}
                  </span>
                  <CountryCombobox
                    value={draft.tax_domicile_country_code}
                    onChange={(next) =>
                      patchDraft("tax_domicile_country_code", next.toUpperCase())
                    }
                    allowEmpty
                    ariaLabel={t("financeParty.taxDomicile")}
                  />
                </label>
                {taxProfile.slots.map((slot) => {
                  const fieldKey = `tax_id_${slot.slot}` as const;
                  const label =
                    slot.labelOverride?.trim() || t(slot.labelI18nKey);
                  return (
                    <label key={slot.slot} className="space-y-1">
                      <span className="text-[var(--shell-text-muted)]">{label}</span>
                      <Input
                        value={draft[fieldKey]}
                        required={Boolean(slot.required)}
                        onChange={(e) => patchTaxId(slot.slot, e.target.value)}
                      />
                    </label>
                  );
                })}
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">{t("finance.currency")}</span>
                  <CurrencyCombobox
                    value={draft.default_currency_code}
                    onChange={(next) => patchDraft("default_currency_code", next)}
                    allowEmpty
                    ariaLabel={t("finance.currency")}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">
                    {t("financeParty.language")}
                  </span>
                  <NativeSelect
                    value={draft.default_language_code}
                    onChange={(e) => patchDraft("default_language_code", e.target.value)}
                    aria-label={t("financeParty.language")}
                  >
                    <option value="">{t("common.none")}</option>
                    {LOCALE_CODES.map((code) => (
                      <option key={code} value={code}>
                        {t(LOCALE_LABEL_KEYS[code])}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">
                    {t("financeParty.paymentTerms")}
                  </span>
                  <Input
                    value={draft.payment_terms}
                    onChange={(e) => patchDraft("payment_terms", e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">{t("common.email")}</span>
                  <Input
                    type="email"
                    value={draft.email}
                    onChange={(e) => patchDraft("email", e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">{t("common.phone")}</span>
                  <Input
                    value={draft.phone}
                    onChange={(e) => patchDraft("phone", e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">{t("common.website")}</span>
                  <Input
                    value={draft.website}
                    onChange={(e) => patchDraft("website", e.target.value)}
                  />
                </label>
                <div className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">{t("financeParty.site")}</span>
                  <p className="font-medium leading-8">{siteName ?? "—"}</p>
                </div>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">{t("common.status")}</span>
                  <NativeSelect
                    value={draft.status}
                    onChange={(e) =>
                      patchDraft("status", e.target.value as CoreDraft["status"])
                    }
                  >
                    {FINANCE_PARTY_STATUS_VALUES.map((status) => (
                      <option key={status} value={status}>
                        {statusLabels[status] ?? status}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              </div>
            </div>
            {data.schemaCustomFields.length > 0 ? (
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">{t("financeParty.customFields.title")}</h3>
                <div className="grid grid-cols-1 gap-4 rounded-[5px] border border-border p-3 text-sm sm:grid-cols-2">
                  {data.schemaCustomFields.map((field) => (
                    <label key={field.id} className="space-y-1">
                      <span className="text-muted-foreground">{field.label}</span>
                      <Input
                        value={draft.customFieldValues[field.field_key] ?? ""}
                        required={field.is_required}
                        onChange={(e) => patchCustomField(field.field_key, e.target.value)}
                      />
                    </label>
                  ))}
                </div>
              </section>
            ) : null}
          </form>
        ) : null}

        {tab === "address" ? <PartyAddressesSection entityType="customer" entityId={c.id} /> : null}

        {tab === "bank" ? <PartyBankAccountsSection entityType="customer" entityId={c.id} /> : null}

        {tab === "contacts" ? <PartyContactsSection entityType="customer" entityId={c.id} /> : null}

        {tab === "notes" ? (
          <EntityNotesPanel entityType="customer" entityId={c.id} />
        ) : null}
      </div>
    </section>
  );
}
