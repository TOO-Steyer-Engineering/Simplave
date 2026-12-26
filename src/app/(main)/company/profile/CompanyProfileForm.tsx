"use client";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { useT } from "@/i18n/useT";
import { useI18n } from "@/i18n/I18nProvider";
import {
  mergePersistPhase,
  SaveCommitButton,
  useDirtySerialized,
  useSaveFeedback,
} from "@/components/save-state";
import { validatePostalCode } from "@/lib/validation/postal";
import { CountryCombobox } from "@/components/system/CountryCombobox";
import { CompanyFormField, CompanySection } from "@/components/company/CompanyPage";
import { formDialogControlClass } from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";
import {
  saveCompanyProfile,
  type CompanyProfileData,
  type HqLocationData,
  type LegalFormCatalogItem,
  type PrimaryLegalFormData,
  type PrimaryLegalEntityTaxData,
} from "./actions";

const LOCALE_OPTIONS = [
  { value: "de", labelKey: "company.profile.masterData.locale.de" },
  { value: "en", labelKey: "company.profile.masterData.locale.en" },
  { value: "es", labelKey: "company.profile.masterData.locale.es" },
  { value: "it", labelKey: "company.profile.masterData.locale.it" },
  { value: "nl", labelKey: "company.profile.masterData.locale.nl" },
  { value: "ru", labelKey: "company.profile.masterData.locale.ru" },
  { value: "pl", labelKey: "company.profile.masterData.locale.pl" },
  { value: "fr", labelKey: "company.profile.masterData.locale.fr" },
] as const;

function catalogLang(locale: string): string {
  if (locale.startsWith("de")) return "de";
  if (locale.startsWith("en")) return "en";
  if (locale.startsWith("fr")) return "fr";
  if (locale.startsWith("es")) return "es";
  if (locale.startsWith("it")) return "it";
  if (locale.startsWith("nl")) return "nl";
  if (locale.startsWith("pl")) return "pl";
  if (locale.startsWith("ru")) return "ru";
  return "en";
}

type Props = {
  initialCompanyProfile: CompanyProfileData;
  initialHqLocation: HqLocationData | null;
  initialTaxData: PrimaryLegalEntityTaxData;
  initialLegalForm: PrimaryLegalFormData;
  legalForms: LegalFormCatalogItem[];
};

export function CompanyProfileForm({
  initialCompanyProfile,
  initialHqLocation,
  initialTaxData,
  initialLegalForm,
  legalForms,
}: Props) {
  const t = useT();
  const { locale } = useI18n();
  const { showPersistSuccess, showPersistError } = useSaveFeedback();
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileData>(initialCompanyProfile);
  const [hqLocation, setHqLocation] = useState<HqLocationData>(
    initialHqLocation ?? {
      country_code: initialCompanyProfile.default_language?.startsWith("de") ? "DE" : "AT",
      postal_code: "",
      city: "",
      street: "",
      house_no: "",
      location_code: "",
    },
  );
  const [taxData, setTaxData] = useState<PrimaryLegalEntityTaxData>(initialTaxData);
  const [legalForm, setLegalForm] = useState<PrimaryLegalFormData>(initialLegalForm);
  const [saving, setSaving] = useState(false);
  const [postalError, setPostalError] = useState<string | null>(null);

  const effectiveHq = hqLocation;

  const initialHq = initialHqLocation ?? {
    country_code: initialCompanyProfile.default_language?.startsWith("de") ? "DE" : "AT",
    postal_code: "",
    city: "",
    street: "",
    house_no: "",
    location_code: "",
  };

  const filteredForms = useMemo(
    () => legalForms.filter((f) => f.country_code === effectiveHq.country_code),
    [legalForms, effectiveHq.country_code],
  );
  const lang = catalogLang(locale);

  const initialSerialized = useMemo(
    () =>
      JSON.stringify({
        cp: initialCompanyProfile,
        hq: initialHq,
        tax: initialTaxData,
        lf: initialLegalForm,
      }),
    [initialCompanyProfile, initialHq, initialTaxData, initialLegalForm],
  );

  const currentSerialized = useMemo(
    () =>
      JSON.stringify({
        cp: companyProfile,
        hq: hqLocation,
        tax: taxData,
        lf: legalForm,
      }),
    [companyProfile, hqLocation, taxData, legalForm],
  );

  const { phase: basePhase, commitSuccess } = useDirtySerialized(initialSerialized, currentSerialized);
  const buttonPhase = mergePersistPhase(basePhase, saving);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPostalError(null);
    if (effectiveHq.postal_code?.trim()) {
      const result = validatePostalCode(effectiveHq.country_code, effectiveHq.postal_code);
      if (!result.ok) {
        setPostalError(t("validation.postal.invalid"));
        return;
      }
    }

    setSaving(true);

    const result = await saveCompanyProfile({
      companyProfile,
      hqLocation: effectiveHq,
      taxData,
      legalForm,
    });

    setSaving(false);
    if (result.ok) {
      commitSuccess();
      showPersistSuccess();
    } else {
      showPersistError(result.error ?? t("errors.codes.UNKNOWN"));
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <CompanySection
        title={t("company.profile.masterData.title")}
        description={
          <>
            <span>{t("company.profile.masterData.desc")}</span>
            <span className="mt-2 block text-sm text-muted-foreground">
              {t("company.profile.masterData.furtherLegalEntitiesHint")}{" "}
              <Link href={Routes.company.legalEntities} className="text-[var(--theme-link)] hover:underline">
                {t("company.profile.masterData.furtherLegalEntitiesLink")}
              </Link>
            </span>
          </>
        }
        contentClassName="ui-form-grid"
      >
        <CompanyFormField
          label={t("company.profile.masterData.legalEntityName")}
          htmlFor="cp-legal-entity-name"
        >
          <Input
            id="cp-legal-entity-name"
            type="text"
            value={companyProfile.legal_entity_name}
            onChange={(e) => setCompanyProfile((p) => ({ ...p, legal_entity_name: e.target.value }))}
            required
            className={formDialogControlClass}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.legalForm.title")} htmlFor="cp-legal-form">
          <NativeSelect
            id="cp-legal-form"
            className={formDialogControlClass}
            value={legalForm.legal_form_code}
            onChange={(e) => setLegalForm((f) => ({ ...f, legal_form_code: e.target.value }))}
          >
            <option value="">—</option>
            {filteredForms.map((f) => (
              <option key={f.code} value={f.code}>
                {(f.label_i18n as Record<string, string>)[lang] ?? f.code}
              </option>
            ))}
            <option value="__other__">{t("company.legalForm.other")}</option>
          </NativeSelect>
        </CompanyFormField>
        <CompanyFormField
          label={t("company.legalForm.otherPlaceholder")}
          htmlFor="cp-legal-form-other"
          span={2}
        >
          <Input
            id="cp-legal-form-other"
            className={formDialogControlClass}
            value={legalForm.legal_form_other}
            onChange={(e) => setLegalForm((f) => ({ ...f, legal_form_other: e.target.value }))}
            placeholder={t("company.legalForm.otherPlaceholder")}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.masterData.generalEmail")} htmlFor="cp-email">
          <Input
            id="cp-email"
            type="email"
            value={companyProfile.general_email}
            onChange={(e) => setCompanyProfile((p) => ({ ...p, general_email: e.target.value }))}
            className={formDialogControlClass}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.masterData.generalPhone")} htmlFor="cp-phone">
          <Input
            id="cp-phone"
            type="tel"
            value={companyProfile.general_phone}
            onChange={(e) => setCompanyProfile((p) => ({ ...p, general_phone: e.target.value }))}
            className={formDialogControlClass}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.masterData.website")} htmlFor="cp-website">
          <Input
            id="cp-website"
            type="url"
            value={companyProfile.website}
            onChange={(e) => setCompanyProfile((p) => ({ ...p, website: e.target.value }))}
            className={formDialogControlClass}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.masterData.defaultLanguage")} htmlFor="cp-locale">
          <NativeSelect
            id="cp-locale"
            value={companyProfile.default_language}
            onChange={(e) => setCompanyProfile((p) => ({ ...p, default_language: e.target.value }))}
            className={formDialogControlClass}
          >
            {LOCALE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(opt.labelKey)}
              </option>
            ))}
          </NativeSelect>
        </CompanyFormField>
      </CompanySection>

      <CompanySection
        title={
          <span className="flex flex-wrap items-center gap-2">
            {t("company.profile.hq.title")}
            <Badge variant="secondary">{t("company.locationType.hq")}</Badge>
          </span>
        }
        description={
          <>
            <span>{t("company.profile.hq.desc")}</span>
            <span className="mt-2 block text-sm text-muted-foreground">
              {t("company.profile.hq.singleSourceHint")}{" "}
              <Link href={Routes.company.locations} className="text-[var(--theme-link)] hover:underline">
                {t("company.profile.hq.linkManageLocations")}
              </Link>
            </span>
            <span className="mt-2 block text-xs text-muted-foreground">
              {t("company.profile.hq.hqfFootnote")}
            </span>
          </>
        }
        contentClassName="ui-form-grid"
      >
        <CompanyFormField label={t("company.profile.hq.fields.country")} htmlFor="company-profile-hq-country">
          <CountryCombobox
            id="company-profile-hq-country"
            value={effectiveHq.country_code}
            onChange={(nextCode) => {
              setHqLocation((h) => ({
                ...h,
                country_code: nextCode,
              }));
              if (effectiveHq.postal_code?.trim()) {
                const result = validatePostalCode(nextCode, effectiveHq.postal_code);
                setPostalError(result.ok ? null : t("validation.postal.invalid"));
              }
            }}
            ariaLabel={t("company.profile.hq.fields.country")}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.hq.fields.postalCode")} htmlFor="cp-hq-postal">
          <Input
            id="cp-hq-postal"
            type="text"
            value={effectiveHq.postal_code}
            onChange={(e) => {
              setHqLocation((h) => ({
                ...h,
                postal_code: e.target.value,
              }));
              setPostalError(null);
            }}
            onBlur={() => {
              if (effectiveHq.postal_code?.trim()) {
                const result = validatePostalCode(effectiveHq.country_code, effectiveHq.postal_code);
                setPostalError(result.ok ? null : t("validation.postal.invalid"));
              }
            }}
            placeholder={t("company.locations.placeholders.postalCode")}
            aria-invalid={Boolean(postalError)}
            className={cn(formDialogControlClass, postalError && "border-destructive")}
          />
          {postalError ? <p className="text-sm text-destructive">{postalError}</p> : null}
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.hq.fields.city")} htmlFor="cp-hq-city">
          <Input
            id="cp-hq-city"
            type="text"
            value={effectiveHq.city}
            onChange={(e) =>
              setHqLocation((h) => ({
                ...h,
                city: e.target.value,
              }))
            }
            className={formDialogControlClass}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.hq.fields.street")} htmlFor="cp-hq-street">
          <Input
            id="cp-hq-street"
            type="text"
            value={effectiveHq.street}
            onChange={(e) =>
              setHqLocation((h) => ({
                ...h,
                street: e.target.value,
              }))
            }
            className={formDialogControlClass}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.hq.fields.houseNo")} htmlFor="cp-hq-house">
          <Input
            id="cp-hq-house"
            type="text"
            value={effectiveHq.house_no}
            onChange={(e) =>
              setHqLocation((h) => ({
                ...h,
                house_no: e.target.value,
              }))
            }
            className={formDialogControlClass}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.hq.fields.locationCode")} htmlFor="cp-hq-code">
          <Input
            id="cp-hq-code"
            type="text"
            value={effectiveHq.location_code}
            onChange={(e) =>
              setHqLocation((h) => ({
                ...h,
                location_code: e.target.value,
              }))
            }
            className={formDialogControlClass}
          />
        </CompanyFormField>
      </CompanySection>

      <CompanySection
        title={t("company.profile.taxIds.title")}
        description={
          <>
            {t("company.profile.taxIds.desc")}
            <span className="mt-1 block text-xs text-muted-foreground">{t("company.profile.taxIds.hint")}</span>
          </>
        }
        contentClassName="ui-form-grid"
      >
        <CompanyFormField label={t("company.profile.taxIds.fields.vatId")} htmlFor="cp-vat">
          <Input
            id="cp-vat"
            type="text"
            value={taxData.vat_id}
            onChange={(e) => setTaxData((d) => ({ ...d, vat_id: e.target.value }))}
            className={formDialogControlClass}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.taxIds.fields.taxNumber")} htmlFor="cp-tax-no">
          <Input
            id="cp-tax-no"
            type="text"
            value={taxData.tax_number}
            onChange={(e) => setTaxData((d) => ({ ...d, tax_number: e.target.value }))}
            className={formDialogControlClass}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.taxIds.fields.commercialRegister")} htmlFor="cp-reg">
          <Input
            id="cp-reg"
            type="text"
            value={taxData.commercial_register}
            onChange={(e) => setTaxData((d) => ({ ...d, commercial_register: e.target.value }))}
            placeholder={t("company.profile.taxIds.fields.commercialRegisterPlaceholder")}
            className={formDialogControlClass}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.taxIds.fields.commercialRegisterNumber")} htmlFor="cp-reg-no">
          <Input
            id="cp-reg-no"
            type="text"
            value={taxData.commercial_register_number}
            onChange={(e) =>
              setTaxData((d) => ({
                ...d,
                commercial_register_number: e.target.value,
              }))
            }
            className={formDialogControlClass}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.taxIds.fields.eori")} htmlFor="cp-eori">
          <Input
            id="cp-eori"
            type="text"
            value={taxData.eori}
            onChange={(e) => setTaxData((d) => ({ ...d, eori: e.target.value }))}
            className={formDialogControlClass}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.taxIds.fields.businessId")} htmlFor="cp-business-id">
          <Input
            id="cp-business-id"
            type="text"
            value={taxData.business_id}
            onChange={(e) => setTaxData((d) => ({ ...d, business_id: e.target.value }))}
            className={formDialogControlClass}
          />
        </CompanyFormField>
        <CompanyFormField label={t("company.profile.taxIds.fields.otherTaxId")} htmlFor="cp-other-tax" span={2}>
          <Input
            id="cp-other-tax"
            type="text"
            value={taxData.other_tax_id}
            onChange={(e) => setTaxData((d) => ({ ...d, other_tax_id: e.target.value }))}
            className={formDialogControlClass}
          />
        </CompanyFormField>
      </CompanySection>

      <SaveCommitButton phase={buttonPhase} type="submit" />
    </form>
  );
}
