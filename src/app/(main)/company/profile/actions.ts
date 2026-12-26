"use server";

/**
 * DCL-03: HQ (`locations.type = 'hq'`) wird nur noch über `persistHqLocationRow` geschrieben –
 * dieselbe Quelle wie die Standort-Hauptoberfläche.
 * Profil = Editor des Haupt-Rechtsträgers (Name, Rechtsform, Steuern, Registeradresse = HQ).
 */
import { createClient } from "@/lib/database/server";
import { getCurrentTenantId } from "@/lib/server/request-context";
import { revalidatePath } from "next/cache";
import type { ErrorCode } from "@/lib/errors/codes";
import { persistHqLocationRow } from "@/lib/company/hq-location-sync";
import { resolveLegalFormFields } from "@/lib/company/legal-entity-form-payload";
import { buildPrimaryLegalEntityPersistRow } from "@/lib/company/primary-legal-entity-identity";
import { Routes } from "@/lib/routes";

export type CompanyProfileData = {
  legal_entity_name: string;
  general_email: string;
  general_phone: string;
  website: string;
  default_language: string;
};

export type HqLocationData = {
  id?: string;
  country_code: string;
  postal_code: string;
  city: string;
  street: string;
  house_no: string;
  location_code: string;
};

export type PrimaryLegalEntityTaxData = {
  vat_id: string;
  tax_number: string;
  commercial_register: string;
  commercial_register_number: string;
  eori: string;
  business_id: string;
  other_tax_id: string;
};

export type PrimaryLegalFormData = {
  legal_form_code: string;
  legal_form_other: string;
};

export type LegalFormCatalogItem = {
  country_code: string;
  code: string;
  label_i18n: Record<string, string>;
};

export type PrimaryLegalEntitySummary = {
  id: string;
  name: string;
  legal_form_label: string | null;
  country_code: string;
  is_primary: boolean;
} | null;

export type LoadCompanyProfileResult = {
  companyProfile: CompanyProfileData;
  hqLocation: HqLocationData | null;
  primaryLegalEntity: PrimaryLegalEntitySummary;
  primaryLegalEntityTaxData: PrimaryLegalEntityTaxData;
  primaryLegalForm: PrimaryLegalFormData;
  legalForms: LegalFormCatalogItem[];
  tenant_id?: string;
  error_code?: ErrorCode;
};

const EMPTY_TAX: PrimaryLegalEntityTaxData = {
  vat_id: "",
  tax_number: "",
  commercial_register: "",
  commercial_register_number: "",
  eori: "",
  business_id: "",
  other_tax_id: "",
};

const EMPTY_LEGAL_FORM: PrimaryLegalFormData = { legal_form_code: "", legal_form_other: "" };

async function getTenantId(): Promise<string | null> {
  return getCurrentTenantId();
}

function revalidateCompanyIdentityPaths() {
  revalidatePath(Routes.company.profile);
  revalidatePath(Routes.settings.company.profile);
  revalidatePath(Routes.company.locations);
  revalidatePath(Routes.settings.company.locations);
  revalidatePath(Routes.company.legalEntities);
  revalidatePath(Routes.settings.company.legalEntities);
}

export async function loadCompanyProfileData(): Promise<LoadCompanyProfileResult> {
  const supabase = await createClient();
  const tenantId = await getTenantId();
  if (!tenantId) {
    return {
      companyProfile: {
        legal_entity_name: "",
        general_email: "",
        general_phone: "",
        website: "",
        default_language: "de",
      },
      hqLocation: null,
      primaryLegalEntity: null,
      primaryLegalEntityTaxData: EMPTY_TAX,
      primaryLegalForm: EMPTY_LEGAL_FORM,
      legalForms: [],
      error_code: "TENANT_NOT_SET",
    };
  }

  const { data: ts } = await supabase
    .from("tenant_settings")
    .select("legal_name, country_code, email, phone, website, default_locale")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  const { data: tenant } = await supabase.from("tenants").select("name").eq("id", tenantId).maybeSingle();

  const { data: hqLoc } = await supabase
    .from("locations")
    .select("id, country, postal_code, city, street, house_no, code")
    .eq("tenant_id", tenantId)
    .eq("type", "hq")
    .maybeSingle();

  const { data: legalEntities } = await supabase
    .from("hr_core_legal_entities")
    .select(
      "id, name, country, legal_form_code, legal_form_other, is_primary, registration_no, tax_no, vat_id, commercial_register, eori, business_id, other_tax_id",
    )
    .eq("tenant_id", tenantId);

  const { data: legalFormRows } = await supabase
    .schema("core")
    .from("legal_form_catalog")
    .select("country_code, code, label_i18n")
    .eq("is_active", true)
    .order("sort_order");

  const primaryEntity = legalEntities?.find((e) => e.is_primary);
  const legalEntityName =
    ((primaryEntity?.name as string | undefined)?.trim() ||
      (ts?.legal_name as string | undefined)?.trim() ||
      (tenant?.name as string | undefined)?.trim() ||
      "") ?? "";

  const companyProfile: CompanyProfileData = {
    legal_entity_name: legalEntityName,
    general_email: (ts?.email as string) ?? "",
    general_phone: (ts?.phone as string) ?? "",
    website: (ts?.website as string) ?? "",
    default_language: (ts?.default_locale as string) ?? "de",
  };

  const hqLocation: HqLocationData | null = hqLoc
    ? {
        id: hqLoc.id,
        country_code:
          (hqLoc.country as string) ||
          (primaryEntity?.country as string) ||
          (ts?.country_code as string) ||
          "DE",
        postal_code: (hqLoc.postal_code as string) ?? "",
        city: (hqLoc.city as string) ?? "",
        street: (hqLoc.street as string) ?? "",
        house_no: (hqLoc.house_no as string) ?? "",
        location_code: (hqLoc.code as string) ?? "",
      }
    : primaryEntity
      ? {
          country_code: (primaryEntity.country as string) || "DE",
          postal_code: "",
          city: "",
          street: "",
          house_no: "",
          location_code: "",
        }
      : null;

  const primaryLegalEntity: PrimaryLegalEntitySummary = primaryEntity
    ? {
        id: primaryEntity.id,
        name: primaryEntity.name,
        legal_form_label:
          (primaryEntity.legal_form_other as string) ?? (primaryEntity.legal_form_code as string) ?? null,
        country_code: (primaryEntity.country as string) ?? "DE",
        is_primary: true,
      }
    : null;

  const useOther = Boolean((primaryEntity?.legal_form_other as string | null)?.trim());
  const primaryLegalForm: PrimaryLegalFormData = primaryEntity
    ? {
        legal_form_code: useOther ? "__other__" : ((primaryEntity.legal_form_code as string) ?? ""),
        legal_form_other: (primaryEntity.legal_form_other as string) ?? "",
      }
    : EMPTY_LEGAL_FORM;

  const primaryLegalEntityTaxData: PrimaryLegalEntityTaxData = primaryEntity
    ? {
        vat_id: (primaryEntity.vat_id as string) ?? "",
        tax_number: (primaryEntity.tax_no as string) ?? "",
        commercial_register: (primaryEntity.commercial_register as string) ?? "",
        commercial_register_number: (primaryEntity.registration_no as string) ?? "",
        eori: (primaryEntity.eori as string) ?? "",
        business_id: (primaryEntity.business_id as string) ?? "",
        other_tax_id: (primaryEntity.other_tax_id as string) ?? "",
      }
    : EMPTY_TAX;

  return {
    companyProfile,
    hqLocation,
    primaryLegalEntity,
    primaryLegalEntityTaxData,
    primaryLegalForm,
    legalForms: (legalFormRows as LegalFormCatalogItem[]) ?? [],
    tenant_id: tenantId,
  };
}

export type SaveCompanyProfileInput = {
  companyProfile: CompanyProfileData;
  hqLocation: HqLocationData | null;
  taxData: PrimaryLegalEntityTaxData;
  legalForm: PrimaryLegalFormData;
};

export async function saveCompanyProfile(
  input: SaveCompanyProfileInput,
): Promise<{ ok: true } | { ok: false; error_code: ErrorCode; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId();
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }

  const { companyProfile, hqLocation, taxData, legalForm } = input;
  const legalEntityName = companyProfile.legal_entity_name.trim();
  if (!legalEntityName) {
    return { ok: false, error_code: "UNKNOWN", error: "legal_entity_name" };
  }

  const country = hqLocation?.country_code?.trim() || "DE";
  const formFields = resolveLegalFormFields(legalForm.legal_form_code, legalForm.legal_form_other);
  const persistRow = buildPrimaryLegalEntityPersistRow({
    name: legalEntityName,
    country,
    legal_form_code: formFields.legal_form_code,
    legal_form_other: formFields.legal_form_other,
    vat_id: taxData.vat_id,
    tax_no: taxData.tax_number,
    commercial_register: taxData.commercial_register,
    registration_no: taxData.commercial_register_number,
    eori: taxData.eori,
    business_id: taxData.business_id,
    other_tax_id: taxData.other_tax_id,
    hq: hqLocation,
  });

  const { error: tenantError } = await supabase
    .from("tenants")
    .update({ name: legalEntityName })
    .eq("id", tenantId);

  if (tenantError) {
    return { ok: false, error_code: "UNKNOWN", error: tenantError.message };
  }

  const { error: tsError } = await supabase.from("tenant_settings").upsert(
    {
      tenant_id: tenantId,
      legal_name: legalEntityName,
      country_code: country,
      email: companyProfile.general_email || null,
      phone: companyProfile.general_phone || null,
      website: companyProfile.website || null,
      default_locale: companyProfile.default_language || "de",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id" },
  );

  if (tsError) {
    return { ok: false, error_code: "UNKNOWN", error: tsError.message };
  }

  let primaryEntityId: string | null = null;
  const { data: primaryRow } = await supabase
    .from("hr_core_legal_entities")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("is_primary", true)
    .maybeSingle();

  if (primaryRow) {
    primaryEntityId = (primaryRow as { id: string }).id;
  } else {
    const { data: anyEntity } = await supabase
      .from("hr_core_legal_entities")
      .select("id")
      .eq("tenant_id", tenantId)
      .limit(1)
      .maybeSingle();

    if (anyEntity) {
      primaryEntityId = (anyEntity as { id: string }).id;
      await supabase.from("hr_core_legal_entities").update({ is_primary: false }).eq("tenant_id", tenantId);
      await supabase
        .from("hr_core_legal_entities")
        .update({ is_primary: true })
        .eq("id", primaryEntityId)
        .eq("tenant_id", tenantId);
    } else {
      const { data: newEntity, error: insertErr } = await supabase
        .from("hr_core_legal_entities")
        .insert({ tenant_id: tenantId, ...persistRow })
        .select("id")
        .single();

      if (insertErr || !newEntity) {
        return { ok: false, error_code: "UNKNOWN", error: insertErr?.message };
      }
      primaryEntityId = (newEntity as { id: string }).id;
    }
  }

  const hqPersist = await persistHqLocationRow(supabase, {
    tenantId,
    existingHqId: hqLocation?.id ?? null,
    hqDisplayName: legalEntityName,
    country,
    postal_code: hqLocation?.postal_code?.trim() || null,
    city: hqLocation?.city?.trim() || null,
    street: hqLocation?.street?.trim() || null,
    house_no: hqLocation?.house_no?.trim() || null,
    code: hqLocation?.location_code?.trim() || null,
    legal_entity_id: primaryEntityId,
  });
  if (!hqPersist.ok) {
    return { ok: false, error_code: "UNKNOWN", error: hqPersist.message };
  }

  if (primaryEntityId) {
    const { error: entityError } = await supabase
      .from("hr_core_legal_entities")
      .update({ ...persistRow, updated_at: new Date().toISOString() })
      .eq("id", primaryEntityId)
      .eq("tenant_id", tenantId);

    if (entityError) {
      return { ok: false, error_code: "UNKNOWN", error: entityError.message };
    }
  }

  revalidateCompanyIdentityPaths();
  return { ok: true };
}
