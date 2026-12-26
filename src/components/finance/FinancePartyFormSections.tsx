"use client";
import { NativeSelect } from "@/components/ui/native-select";

import Link from "next/link";
import { BookUser, Plus, UserRound } from "lucide-react";
import { CountryCombobox } from "@/components/system/CountryCombobox";
import { CurrencyCombobox } from "@/components/system/CurrencyCombobox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import type {
  PartyAddressForm,
  PartyAddressEntryType,
  PartyAddressesListForm,
  PartyContactDraft,
} from "@/lib/finance/party-address";
import {
  MAX_PARTY_ADDRESSES,
  emptyPartyAddressForm,
  nextPartyAddressEntryType,
} from "@/lib/finance/party-address";
import type { PartyLookups } from "@/lib/finance/party-lookups";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
  formDialogFullscreenFieldGridClass,
  formDialogFullscreenSectionCardClass,
  formDialogFullscreenSplitClass,
  formDialogFullscreenSplitSpanClass,
  formDialogPairClass,
} from "@/lib/ui/dialog-form-patterns";

export function FinancePartyFormSection({
  title,
  children,
  bordered = false,
  className,
}: {
  title: string;
  children: React.ReactNode;
  bordered?: boolean;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "min-w-0 space-y-3",
        formDialogFullscreenSectionCardClass,
        bordered && "border-t border-[var(--shell-border-strong)] pt-4",
        className,
      )}
    >
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{title}</h3>
      {children}
    </section>
  );
}

function PartySelect({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className={formDialogFieldStackClass}>
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={formDialogControlClass}
      >
        {children}
      </NativeSelect>
    </div>
  );
}

export type PartyClassification = {
  default_currency_code: string;
  default_language_code: string;
  status: string;
  site_id: string;
  payment_terms: string;
};

export type PartyCompanyFields = {
  name: string;
  legal_name: string;
  party_number: string;
  vat_id: string;
  tax_number: string;
};

export type PartyBankFields = {
  bank_iban: string;
  bank_bic: string;
  bank_account_holder: string;
};

/** Zahlungsziel in Tagen aus gespeichertem Text (z. B. „14“ oder „14 Tage netto“). */
export function paymentTermsDaysValue(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^\d+$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/^(\d+)/);
  return match?.[1] ?? "";
}

export function FinancePartyCompanyFields({
  idPrefix,
  values,
  onChange,
  partyNumberLabel,
  legalNameLabel,
  autoFocus = false,
}: {
  idPrefix: string;
  values: PartyCompanyFields;
  onChange: (next: PartyCompanyFields) => void;
  partyNumberLabel: string;
  legalNameLabel: string;
  autoFocus?: boolean;
}) {
  const t = useT();

  function setField<K extends keyof PartyCompanyFields>(key: K, value: PartyCompanyFields[K]) {
    onChange({ ...values, [key]: value });
  }

  return (
    <div className={cn("space-y-3", formDialogFullscreenFieldGridClass)}>
      <div className={formDialogFieldStackClass}>
        <Label htmlFor={`${idPrefix}-name`}>{t("finance.form.nameRequired")}</Label>
        <Input
          id={`${idPrefix}-name`}
          value={values.name}
          onChange={(e) => setField("name", e.target.value)}
          required
          autoFocus={autoFocus}
        />
      </div>
      <div className={formDialogFieldStackClass}>
        <Label htmlFor={`${idPrefix}-legal`}>{legalNameLabel}</Label>
        <Input
          id={`${idPrefix}-legal`}
          value={values.legal_name}
          onChange={(e) => setField("legal_name", e.target.value)}
        />
      </div>
      <div
        className={cn(formDialogPairClass, "group-data-[fullscreen=true]/dialog:contents")}
      >
        <div className={formDialogFieldStackClass}>
          <Label htmlFor={`${idPrefix}-number`}>{partyNumberLabel}</Label>
          <Input
            id={`${idPrefix}-number`}
            value={values.party_number}
            onChange={(e) => setField("party_number", e.target.value)}
          />
        </div>
        <div className={formDialogFieldStackClass}>
          <Label htmlFor={`${idPrefix}-vat`}>{t("financeCustomers.vatId")}</Label>
          <Input
            id={`${idPrefix}-vat`}
            value={values.vat_id}
            onChange={(e) => setField("vat_id", e.target.value)}
          />
        </div>
      </div>
      <div className={formDialogFieldStackClass}>
        <Label htmlFor={`${idPrefix}-tax`}>{t("financeParty.taxNumber")}</Label>
        <Input
          id={`${idPrefix}-tax`}
          value={values.tax_number}
          onChange={(e) => setField("tax_number", e.target.value)}
        />
      </div>
    </div>
  );
}

export function FinancePartyBankFields({
  idPrefix,
  values,
  onChange,
}: {
  idPrefix: string;
  values: PartyBankFields;
  onChange: (next: PartyBankFields) => void;
}) {
  const t = useT();

  function setField<K extends keyof PartyBankFields>(key: K, value: PartyBankFields[K]) {
    onChange({ ...values, [key]: value });
  }

  return (
    <div className="space-y-3">
      <div className={formDialogFieldStackClass}>
        <Label htmlFor={`${idPrefix}-iban`}>{t("financeVendors.iban")}</Label>
        <Input
          id={`${idPrefix}-iban`}
          value={values.bank_iban}
          onChange={(e) => setField("bank_iban", e.target.value)}
        />
      </div>
      <div className={formDialogPairClass}>
        <div className={formDialogFieldStackClass}>
          <Label htmlFor={`${idPrefix}-bic`}>{t("financeVendors.bic")}</Label>
          <Input
            id={`${idPrefix}-bic`}
            value={values.bank_bic}
            onChange={(e) => setField("bank_bic", e.target.value)}
          />
        </div>
        <div className={formDialogFieldStackClass}>
          <Label htmlFor={`${idPrefix}-account-holder`}>{t("financeVendors.accountHolder")}</Label>
          <Input
            id={`${idPrefix}-account-holder`}
            value={values.bank_account_holder}
            onChange={(e) => setField("bank_account_holder", e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}

export function FinancePartyClassificationFields({
  values,
  onChange,
  lookups,
  idPrefix,
  showSite = false,
}: {
  values: PartyClassification;
  onChange: (next: PartyClassification) => void;
  lookups: PartyLookups | null;
  idPrefix: string;
  showSite?: boolean;
}) {
  const t = useT();

  function setField<K extends keyof PartyClassification>(key: K, value: PartyClassification[K]) {
    onChange({ ...values, [key]: value });
  }

  return (
    <div className={cn("space-y-3", formDialogFullscreenFieldGridClass)}>
      <div className={cn(formDialogPairClass, "group-data-[fullscreen=true]/dialog:contents")}>
        <div className={formDialogFieldStackClass}>
          <Label htmlFor={`${idPrefix}-currency`}>{t("finance.currency")}</Label>
          <CurrencyCombobox
            id={`${idPrefix}-currency`}
            value={values.default_currency_code}
            onChange={(v) => setField("default_currency_code", v)}
            className={formDialogControlClass}
            allowEmpty
          />
        </div>
        <PartySelect
          id={`${idPrefix}-language`}
          label={t("financeParty.language")}
          value={values.default_language_code}
          onChange={(v) => setField("default_language_code", v)}
        >
          <option value="">{t("common.selectPlaceholder")}</option>
          {(lookups?.languages ?? []).map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </PartySelect>
      </div>
      <div className={cn(formDialogPairClass, "group-data-[fullscreen=true]/dialog:contents")}>
        <PartySelect
          id={`${idPrefix}-status`}
          label={t("common.status")}
          value={values.status}
          onChange={(v) => setField("status", v)}
        >
          <option value="active">{t("financeVendors.status.active")}</option>
          <option value="inactive">{t("financeVendors.status.inactive")}</option>
          <option value="blocked">{t("financeVendors.status.blocked")}</option>
        </PartySelect>
        {showSite ? (
          <PartySelect
            id={`${idPrefix}-site`}
            label={t("financeParty.site")}
            value={values.site_id}
            onChange={(v) => setField("site_id", v)}
          >
            <option value="">{t("financeParty.siteNone")}</option>
            {(lookups?.sites ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.code ? `${s.code} · ` : ""}
                {s.name}
              </option>
            ))}
          </PartySelect>
        ) : null}
      </div>
      <div className={formDialogFieldStackClass}>
        <Label htmlFor={`${idPrefix}-payment-terms`}>{t("financeParty.paymentTermsDays")}</Label>
        <Input
          id={`${idPrefix}-payment-terms`}
          type="number"
          min={0}
          step={1}
          inputMode="numeric"
          value={paymentTermsDaysValue(values.payment_terms)}
          onChange={(e) => setField("payment_terms", e.target.value)}
          placeholder={t("financeParty.paymentTermsPlaceholder")}
        />
      </div>
    </div>
  );
}

export function FinancePartyAddressFields({
  form,
  onChange,
  idPrefix,
}: {
  form: PartyAddressForm;
  onChange: (next: PartyAddressForm) => void;
  idPrefix: string;
}) {
  const t = useT();

  function setField<K extends keyof PartyAddressForm>(key: K, value: PartyAddressForm[K]) {
    onChange({ ...form, [key]: value });
  }

  return (
    <div className="space-y-3">
      <div className={formDialogFieldStackClass}>
        <Label htmlFor={`${idPrefix}-attention`}>{t("financeParty.address.attention")}</Label>
        <Input
          id={`${idPrefix}-attention`}
          value={form.attention}
          onChange={(e) => setField("attention", e.target.value)}
          placeholder={t("financeParty.address.attentionPlaceholder")}
        />
      </div>
      <div className={formDialogFieldStackClass}>
        <Label htmlFor={`${idPrefix}-street`}>{t("financeParty.address.street")}</Label>
        <Input
          id={`${idPrefix}-street`}
          value={form.street}
          onChange={(e) => setField("street", e.target.value)}
        />
      </div>
      <div className={formDialogFieldStackClass}>
        <Label htmlFor={`${idPrefix}-street2`}>{t("financeParty.address.street2")}</Label>
        <Input
          id={`${idPrefix}-street2`}
          value={form.street2}
          onChange={(e) => setField("street2", e.target.value)}
        />
      </div>
      <div className={formDialogPairClass}>
        <div className={formDialogFieldStackClass}>
          <Label htmlFor={`${idPrefix}-postal`}>{t("financeParty.address.postalCode")}</Label>
          <Input
            id={`${idPrefix}-postal`}
            value={form.postal_code}
            onChange={(e) => setField("postal_code", e.target.value)}
          />
        </div>
        <div className={formDialogFieldStackClass}>
          <Label htmlFor={`${idPrefix}-city`}>{t("financeParty.address.city")}</Label>
          <Input
            id={`${idPrefix}-city`}
            value={form.city}
            onChange={(e) => setField("city", e.target.value)}
          />
        </div>
      </div>
      <div className={formDialogPairClass}>
        <div className={formDialogFieldStackClass}>
          <Label htmlFor={`${idPrefix}-region`}>{t("financeParty.address.region")}</Label>
          <Input
            id={`${idPrefix}-region`}
            value={form.region}
            onChange={(e) => setField("region", e.target.value)}
          />
        </div>
        <div className={formDialogFieldStackClass}>
          <Label htmlFor={`${idPrefix}-country`}>{t("financeParty.address.country")}</Label>
          <CountryCombobox
            id={`${idPrefix}-country`}
            value={form.country_code}
            onChange={(next) => setField("country_code", next)}
            ariaLabel={t("financeParty.address.country")}
          />
        </div>
      </div>
    </div>
  );
}

export function FinancePartyAddressList({
  entries,
  onChange,
  idPrefix,
}: {
  entries: PartyAddressesListForm;
  onChange: (next: PartyAddressesListForm) => void;
  idPrefix: string;
}) {
  const t = useT();

  function typeLabel(type: PartyAddressEntryType): string {
    switch (type) {
      case "main":
        return t("financeParty.address.tabMain");
      case "billing":
        return t("financeParty.address.tabBilling");
      case "shipping":
        return t("financeParty.address.tabShipping");
      case "other":
        return t("financeParty.address.typeOther");
    }
  }

  function entryHeading(entry: PartyAddressesListForm[number]): string {
    if (entry.type === "other" && entry.form.label.trim()) {
      return entry.form.label.trim();
    }
    return typeLabel(entry.type);
  }

  function setEntry(index: number, next: PartyAddressesListForm[number]) {
    onChange(entries.map((entry, i) => (i === index ? next : entry)));
  }

  function removeEntry(index: number) {
    onChange(entries.filter((_, i) => i !== index));
  }

  function addAddress() {
    const type = nextPartyAddressEntryType(entries);
    if (!type) return;
    onChange([
      ...entries,
      { key: crypto.randomUUID(), type, form: emptyPartyAddressForm() },
    ]);
  }

  const canAdd = entries.length < MAX_PARTY_ADDRESSES && nextPartyAddressEntryType(entries) !== null;

  return (
    <div className={cn("space-y-4", formDialogFullscreenSplitClass)}>
      {entries.map((entry, index) => (
        <div
          key={entry.key}
          className={cn(
            "min-w-0 space-y-3 rounded-[5px] border border-[var(--shell-border-strong)] p-4",
            entry.type === "main" && formDialogFullscreenSplitSpanClass,
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-medium text-[var(--shell-text-primary)]">
              {entryHeading(entry)}
            </h4>
            {entry.type !== "main" ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => removeEntry(index)}>
                {t("financeParty.address.removeAddress")}
              </Button>
            ) : null}
          </div>
          {entry.type === "other" ? (
            <div className={formDialogFieldStackClass}>
              <Label htmlFor={`${idPrefix}-${entry.key}-label`}>{t("financeParty.address.label")}</Label>
              <Input
                id={`${idPrefix}-${entry.key}-label`}
                value={entry.form.label}
                onChange={(e) =>
                  setEntry(index, {
                    ...entry,
                    form: { ...entry.form, label: e.target.value },
                  })
                }
                placeholder={t("financeParty.address.labelPlaceholder")}
              />
            </div>
          ) : null}
          {entry.type !== "main" ? (
            <p className="text-xs text-muted-foreground">{t("financeParty.address.optionalHint")}</p>
          ) : null}
          <FinancePartyAddressFields
            idPrefix={`${idPrefix}-${entry.key}`}
            form={entry.form}
            onChange={(form) => setEntry(index, { ...entry, form })}
          />
        </div>
      ))}
      {canAdd ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={formDialogFullscreenSplitSpanClass}
          onClick={addAddress}
        >
          <Plus aria-hidden />
          {t("financeParty.address.addAddress")}
        </Button>
      ) : null}
    </div>
  );
}

export function FinancePartyPrimaryContactSection({
  contact,
  onOpenCreate,
  onPickExisting,
  onClear,
  partyLabel,
  allowRemove = true,
}: {
  contact: PartyContactDraft | null;
  onOpenCreate: () => void;
  onPickExisting?: () => void;
  onClear: () => void;
  partyLabel: string;
  allowRemove?: boolean;
}) {
  const t = useT();
  const hasContact = Boolean(contact?.name?.trim());

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">{t("financeParty.primaryContactHint", { party: partyLabel })}</p>

      {hasContact && contact ? (
        <div className="flex items-start justify-between gap-3 rounded-[5px] border border-border bg-muted/30 p-3">
          <div className="flex min-w-0 gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[var(--theme-link)]">
              <UserRound className="size-4" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="font-medium">{contact.name}</p>
              {contact.role ? (
                <p className="text-xs text-muted-foreground">{contact.role}</p>
              ) : null}
              <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                {contact.email ? <span>{contact.email}</span> : null}
                {contact.phone ? <span>{contact.phone}</span> : null}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-col gap-1">
            <Button type="button" variant="outline" size="sm" onClick={onOpenCreate}>
              {hasContact ? t("financeParty.changeContact") : t("financeParty.addPrimaryContact")}
            </Button>
            {allowRemove ? (
              <Button type="button" variant="ghost" size="sm" onClick={onClear}>
                {t("financeParty.removeContact")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onOpenCreate}>
            <Plus aria-hidden />
            {t("financeParty.addPrimaryContact")}
          </Button>
          {onPickExisting ? (
            <Button type="button" variant="ghost" size="sm" onClick={onPickExisting}>
              <BookUser aria-hidden />
              {t("financeParty.pickFromContactBook")}
            </Button>
          ) : null}
          <Link href={Routes.finance.contacts} className="text-sm ui-link">
            {t("financeParty.openContactBook")}
          </Link>
        </div>
      )}
    </div>
  );
}

export {
  financePartyDialogBodyClass,
  financePartyDialogContentClass,
  financePartyDialogFooterClass,
  financePartyDialogGridClass,
  financePartyDialogSectionClass,
  formDialogBodyClass,
  formDialogContentClass,
  formDialogControlClass,
  formDialogDatePairClass,
  formDialogFieldClass,
  formDialogFieldLabelClass,
  formDialogFieldStackClass,
  formDialogFooterClass,
  formDialogFullscreenFieldGridClass,
  formDialogFullscreenSectionCardClass,
  formDialogFullscreenSplitClass,
  formDialogFullscreenSplitSpanClass,
  formDialogGridClass,
  formDialogNestedContentClass,
  modalDialogContentClass,
  modalDialogSizeClass,
  modalDialogViewContentClass,
  formDialogPairClass,
  formDialogSectionClass,
} from "@/lib/ui/dialog-form-patterns";
