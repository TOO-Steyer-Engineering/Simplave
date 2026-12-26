/**
 * Central Company Defaults Resolver (D6)
 * Single read-model for normalized Company defaults.
 * All downstream consumers (Finance, Templates, Mail, Projects) MUST use this resolver.
 */

import { cache } from "react";
import { brandingLogoPublicPath, brandingPublicUrl } from "@/lib/company/branding-public-media";
import { getPrimaryCompanyBankAccount } from "@/lib/company/company-banking";
import { createClient } from "@/lib/database/server";
import { resolvePublicAppUrlFromEnv } from "@/lib/server/public-app-url";
import type { CompanyBankAccountScope } from "@/lib/company/company-bank-account-types";
import type { CompanyBankSelectionSourceLevel } from "@/lib/company/company-bank-account-types";
import type { CompanyBankCorrespondentSnapshot } from "@/lib/company/company-bank-correspondent";

export type CompanyDefaultsIdentity = {
  companyName: string | null;
  displayName: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  defaultLocale: string | null;
};

export type CompanyDefaultsHq = {
  countryCode: string | null;
  postalCode: string | null;
  city: string | null;
  street: string | null;
  houseNo: string | null;
  locationCode: string | null;
};

export type CompanyDefaultsLegalEntity = {
  id: string | null;
  name: string | null;
  legalFormCode: string | null;
  legalFormOther: string | null;
  commercialRegister: string | null;
  registrationNo?: string | null;
  vatId: string | null;
  taxNumber: string | null;
  eori: string | null;
  businessId: string | null;
  otherTaxId: string | null;
};

export type CompanyDefaultsBank = {
  id: string | null;
  accountHolder: string | null;
  iban: string | null;
  bic: string | null;
  bankName: string | null;
  currencyCode: string | null;
  /** CB: Template-/Render-Kontext */
  accountLabel?: string | null;
  scope?: CompanyBankAccountScope | null;
  countryCode?: string | null;
  accountPurpose?: string | null;
  selectionSourceLevel?: CompanyBankSelectionSourceLevel | null;
  correspondent?: CompanyBankCorrespondentSnapshot | null;
};

export type CompanyDefaultsBranding = {
  logoUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  accentColor: string | null;
  useLetterheadPdf: boolean;
  documentHeader: string | null;
  documentFooter: string | null;
};

export type CompanyDefaultsCompleteness = {
  hasIdentity: boolean;
  hasHq: boolean;
  hasPrimaryLegalEntity: boolean;
  hasBank: boolean;
  hasBranding: boolean;
};

export type CompanyDefaultsResult = {
  identity: CompanyDefaultsIdentity;
  hq: CompanyDefaultsHq;
  legalEntity: CompanyDefaultsLegalEntity;
  bank: CompanyDefaultsBank;
  branding: CompanyDefaultsBranding;
  completeness: CompanyDefaultsCompleteness;
  warnings: string[];
};

const WARNING_KEYS = {
  missingIdentity: "company.defaults.warnings.missingIdentity",
  missingHq: "company.defaults.warnings.missingHq",
  missingPrimaryLegalEntity: "company.defaults.warnings.missingPrimaryLegalEntity",
  missingDefaultBank: "company.defaults.warnings.missingDefaultBank",
  missingBranding: "company.defaults.warnings.missingBranding",
} as const;

function hasMinimalAddress(hq: CompanyDefaultsHq): boolean {
  return !!(hq.postalCode?.trim() || hq.city?.trim() || hq.street?.trim());
}

export const getCompanyDefaults = cache(async function getCompanyDefaults(
  tenantId: string
): Promise<CompanyDefaultsResult> {
  const supabase = await createClient();

  const emptyIdentity: CompanyDefaultsIdentity = {
    companyName: null,
    displayName: null,
    email: null,
    phone: null,
    website: null,
    defaultLocale: null,
  };

  const emptyHq: CompanyDefaultsHq = {
    countryCode: null,
    postalCode: null,
    city: null,
    street: null,
    houseNo: null,
    locationCode: null,
  };

  const emptyLegalEntity: CompanyDefaultsLegalEntity = {
    id: null,
    name: null,
    legalFormCode: null,
    legalFormOther: null,
    commercialRegister: null,
    vatId: null,
    taxNumber: null,
    eori: null,
    businessId: null,
    otherTaxId: null,
  };

  const emptyBank: CompanyDefaultsBank = {
    id: null,
    accountHolder: null,
    iban: null,
    bic: null,
    bankName: null,
    currencyCode: null,
  };

  const emptyBranding: CompanyDefaultsBranding = {
    logoUrl: null,
    primaryColor: null,
    secondaryColor: null,
    accentColor: null,
    useLetterheadPdf: false,
    documentHeader: null,
    documentFooter: null,
  };

  const result: CompanyDefaultsResult = {
    identity: { ...emptyIdentity },
    hq: { ...emptyHq },
    legalEntity: { ...emptyLegalEntity },
    bank: { ...emptyBank },
    branding: { ...emptyBranding },
    completeness: {
      hasIdentity: false,
      hasHq: false,
      hasPrimaryLegalEntity: false,
      hasBank: false,
      hasBranding: false,
    },
    warnings: [],
  };

  const [
    { data: ts },
    { data: tenant },
    { data: hqLoc },
    { data: legalEntities },
    { data: branding },
  ] = await Promise.all([
    supabase
      .from("tenant_settings")
      .select("legal_name, country_code, email, phone, website, default_locale")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    supabase
      .from("tenants")
      .select("name")
      .eq("id", tenantId)
      .maybeSingle(),
    supabase
      .from("locations")
      .select("country, postal_code, city, street, house_no, code")
      .eq("tenant_id", tenantId)
      .eq("type", "hq")
      .maybeSingle(),
    supabase
      .from("hr_core_legal_entities")
      .select(
        "id, name, country, legal_form_code, legal_form_other, registration_no, tax_no, vat_id, commercial_register, eori, business_id, other_tax_id"
      )
      .eq("tenant_id", tenantId)
      .eq("is_primary", true)
      .maybeSingle(),
    supabase
      .schema("core")
      .from("company_branding")
      .select("primary_color, secondary_color, accent_color, logo_file_id, use_letterhead_pdf")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
  ]);

  result.identity = {
    companyName: (tenant?.name as string) ?? null,
    displayName: (ts?.legal_name as string) ?? null,
    email: (ts?.email as string) ?? null,
    phone: (ts?.phone as string) ?? null,
    website: (ts?.website as string) ?? null,
    defaultLocale: (ts?.default_locale as string) ?? null,
  };

  result.completeness.hasIdentity = !!(
    result.identity.companyName?.trim() || result.identity.displayName?.trim()
  );

  if (hqLoc) {
    result.hq = {
      countryCode: (hqLoc.country as string) ?? (ts?.country_code as string) ?? null,
      postalCode: (hqLoc.postal_code as string) ?? null,
      city: (hqLoc.city as string) ?? null,
      street: (hqLoc.street as string) ?? null,
      houseNo: (hqLoc.house_no as string) ?? null,
      locationCode: (hqLoc.code as string) ?? null,
    };
  }
  result.completeness.hasHq = hasMinimalAddress(result.hq);

  if (legalEntities) {
    result.legalEntity = {
      id: legalEntities.id,
      name: (legalEntities.name as string) ?? null,
      legalFormCode: (legalEntities.legal_form_code as string) ?? null,
      legalFormOther: (legalEntities.legal_form_other as string) ?? null,
      commercialRegister: (legalEntities.commercial_register as string) ?? null,
      registrationNo: (legalEntities.registration_no as string) ?? null,
      vatId: (legalEntities.vat_id as string) ?? null,
      taxNumber: (legalEntities.tax_no as string) ?? null,
      eori: (legalEntities.eori as string) ?? null,
      businessId: (legalEntities.business_id as string) ?? null,
      otherTaxId: (legalEntities.other_tax_id as string) ?? null,
    };
    result.completeness.hasPrimaryLegalEntity = !!result.legalEntity.name?.trim();
  }

  const accountHolder =
    result.identity.displayName?.trim() || result.identity.companyName?.trim() || null;

  // LGD: Kanonische Quelle ausschließlich company_bank_accounts. Kein Legacy-Fallback
  // aus tenant_settings.bank_* – diese Felder sind nur noch für Profil-Anzeige/Bootstrap erlaubt.
  const primaryCompanyBank = await getPrimaryCompanyBankAccount(supabase, tenantId);
  if (primaryCompanyBank) {
    result.bank = {
      id: primaryCompanyBank.id,
      accountHolder: primaryCompanyBank.accountHolder,
      iban: primaryCompanyBank.iban,
      bic: primaryCompanyBank.bic,
      bankName: primaryCompanyBank.bankName,
      currencyCode: primaryCompanyBank.currencyCode,
      accountLabel: primaryCompanyBank.accountLabel,
      scope: primaryCompanyBank.scope,
      countryCode: primaryCompanyBank.countryCode,
      accountPurpose: primaryCompanyBank.accountPurpose,
      selectionSourceLevel: "company_primary",
    };
  } else {
    result.bank = {
      id: null,
      accountHolder,
      iban: null,
      bic: null,
      bankName: null,
      currencyCode: "EUR",
      selectionSourceLevel: null,
    };
  }
  result.completeness.hasBank = !!(
    result.bank.iban?.trim() || result.bank.bankName?.trim()
  );

  if (branding) {
    const logoFileId = branding.logo_file_id as string | null;
    const logoUrl = logoFileId
      ? brandingPublicUrl(resolvePublicAppUrlFromEnv(), brandingLogoPublicPath(tenantId)) || null
      : null;
    result.branding = {
      logoUrl,
      primaryColor: (branding.primary_color as string) ?? null,
      secondaryColor: (branding.secondary_color as string) ?? null,
      accentColor: (branding.accent_color as string) ?? null,
      useLetterheadPdf: (branding.use_letterhead_pdf as boolean) ?? false,
      documentHeader: null,
      documentFooter: null,
    };
    result.completeness.hasBranding = !!result.branding.primaryColor;
  }

  if (!result.completeness.hasIdentity) {
    result.warnings.push(WARNING_KEYS.missingIdentity);
  }
  if (!result.completeness.hasHq) {
    result.warnings.push(WARNING_KEYS.missingHq);
  }
  if (!result.completeness.hasPrimaryLegalEntity) {
    result.warnings.push(WARNING_KEYS.missingPrimaryLegalEntity);
  }
  if (!result.completeness.hasBank) {
    result.warnings.push(WARNING_KEYS.missingDefaultBank);
  }
  if (!result.completeness.hasBranding) {
    result.warnings.push(WARNING_KEYS.missingBranding);
  }

  return result;
});

export type CompanyDefaultsResolvable = Pick<
  CompanyDefaultsResult,
  "identity" | "hq" | "legalEntity" | "bank" | "branding"
>;

/**
 * Resolves a template variable key to a string value from company defaults.
 * Supports D7 normalized variable names.
 */
export function resolveCompanyVariable(
  key: string,
  defaults: CompanyDefaultsResolvable
): string {
  const parts = key.split(".");
  if (parts[0] !== "company") return "";

  switch (parts[1]) {
    case "name":
      return defaults.identity.companyName ?? defaults.identity.displayName ?? "";
    case "displayName":
      return defaults.identity.displayName ?? defaults.identity.companyName ?? "";
    case "email":
      return defaults.identity.email ?? "";
    case "phone":
      return defaults.identity.phone ?? "";
    case "website":
      return defaults.identity.website ?? "";
    case "defaultLocale":
      return defaults.identity.defaultLocale ?? "";
    case "hq":
      if (parts[2] === "countryCode") return defaults.hq.countryCode ?? "";
      if (parts[2] === "postalCode") return defaults.hq.postalCode ?? "";
      if (parts[2] === "city") return defaults.hq.city ?? "";
      if (parts[2] === "street") return defaults.hq.street ?? "";
      if (parts[2] === "houseNo") return defaults.hq.houseNo ?? "";
      if (parts[2] === "locationCode") return defaults.hq.locationCode ?? "";
      return "";
    case "legalEntity":
      if (parts[2] === "name") return defaults.legalEntity.name ?? "";
      if (parts[2] === "legalFormCode") return defaults.legalEntity.legalFormCode ?? "";
      if (parts[2] === "legalFormOther") return defaults.legalEntity.legalFormOther ?? "";
      if (parts[2] === "commercialRegister") return defaults.legalEntity.commercialRegister ?? "";
      if (parts[2] === "vatId") return defaults.legalEntity.vatId ?? "";
      if (parts[2] === "taxNumber") return defaults.legalEntity.taxNumber ?? "";
      if (parts[2] === "eori") return defaults.legalEntity.eori ?? "";
      if (parts[2] === "businessId") return defaults.legalEntity.businessId ?? "";
      if (parts[2] === "otherTaxId") return defaults.legalEntity.otherTaxId ?? "";
      return "";
    case "bank":
      if (parts[2] === "accountHolder") return defaults.bank.accountHolder ?? "";
      if (parts[2] === "iban") return defaults.bank.iban ?? "";
      if (parts[2] === "bic") return defaults.bank.bic ?? "";
      if (parts[2] === "bankName") return defaults.bank.bankName ?? "";
      if (parts[2] === "currencyCode") return defaults.bank.currencyCode ?? "";
      if (parts[2] === "accountLabel") return defaults.bank.accountLabel ?? "";
      if (parts[2] === "scope") return defaults.bank.scope ?? "";
      if (parts[2] === "countryCode") return defaults.bank.countryCode ?? "";
      if (parts[2] === "accountPurpose") return defaults.bank.accountPurpose ?? "";
      if (parts[2] === "selectionSourceLevel") return defaults.bank.selectionSourceLevel ?? "";
      if (parts[2] === "correspondentBankName") return defaults.bank.correspondent?.bankName ?? "";
      if (parts[2] === "correspondentSwift") return defaults.bank.correspondent?.swift ?? "";
      if (parts[2] === "correspondentAccount") return defaults.bank.correspondent?.accountNumber ?? "";
      if (parts[2] === "correspondentCurrency") return defaults.bank.correspondent?.currencyCode ?? "";
      return "";
    case "branding":
      if (parts[2] === "logoUrl") return defaults.branding.logoUrl ?? "";
      if (parts[2] === "primaryColor" || parts[2] === "primary_color")
        return defaults.branding.primaryColor ?? "#111827";
      if (parts[2] === "secondaryColor" || parts[2] === "secondary_color")
        return defaults.branding.secondaryColor ?? "";
      if (parts[2] === "accentColor" || parts[2] === "accent_color")
        return defaults.branding.accentColor ?? "";
      if (parts[2] === "useLetterheadPdf" || parts[2] === "use_letterhead_pdf")
        return defaults.branding.useLetterheadPdf ? "true" : "false";
      if (parts[2] === "display_name") return defaults.identity.displayName ?? defaults.identity.companyName ?? "";
      if (parts[2] === "documentHeader") return defaults.branding.documentHeader ?? "";
      if (parts[2] === "documentFooter") return defaults.branding.documentFooter ?? "";
      return "";
    default:
      return "";
  }
}
