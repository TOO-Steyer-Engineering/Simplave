import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { VendorFormInitial } from "@/components/finance/VendorFormDialog";
import { partyAddressRowsToListForm } from "@/lib/finance/party-address";
import { parsePartyCustomFields } from "@/lib/finance/party-custom-fields";
import {
  loadPartySchemaCustomFields,
  loadTenantTaxIdOverrides,
  type PartySchemaCustomFieldDef,
  type PartyTaxIdOverrideRow,
} from "@/lib/finance/party-custom-field-values.server";

export type VendorDetailVendorRow = {
  id: string;
  vendor_number: string | null;
  name: string;
  legal_name: string | null;
  vat_id: string | null;
  tax_number: string | null;
  tax_domicile_country_code: string | null;
  tax_id_1: string | null;
  tax_id_2: string | null;
  tax_id_3: string | null;
  tax_id_4: string | null;
  payment_terms: string | null;
  default_currency_code: string | null;
  default_language_code: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  bank_iban: string | null;
  bank_bic: string | null;
  bank_account_holder: string | null;
  status: string;
  created_at: string;
  custom_fields: unknown;
};

export type VendorDetailAddressRow = {
  type: string;
  street: string;
  street2: string | null;
  postal_code: string;
  city: string;
  region: string | null;
  country_code: string;
  attention: string | null;
  company_name: string | null;
};

export type VendorDetailContactRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  role: string | null;
  is_primary: boolean;
};

export type VendorDetailPayload = {
  vendor: VendorDetailVendorRow;
  contacts: VendorDetailContactRow[];
  addresses: VendorDetailAddressRow[];
  editInitial: VendorFormInitial;
  taxIdOverrides: PartyTaxIdOverrideRow[];
  schemaCustomFields: PartySchemaCustomFieldDef[];
  customFieldValues: Record<string, string>;
};

export async function loadVendorDetailPayload(
  supabase: SupabaseClient,
  vendorId: string,
): Promise<VendorDetailPayload | null> {
  const { data: vendor, error } = await supabase
    .schema("finance")
    .from("vendors")
    .select(
      "id, vendor_number, name, legal_name, vat_id, tax_number, tax_domicile_country_code, tax_id_1, tax_id_2, tax_id_3, tax_id_4, payment_terms, default_currency_code, default_language_code, email, phone, website, bank_iban, bank_bic, bank_account_holder, status, created_at, custom_fields",
    )
    .eq("id", vendorId)
    .single();

  if (error || !vendor) return null;

  const v = vendor as unknown as VendorDetailVendorRow;

  const [{ data: contacts }, { data: addresses }, taxIdOverrides, schemaCustom] =
    await Promise.all([
      supabase
        .schema("finance")
        .from("vendor_contacts")
        .select("id, name, email, phone, website, role, is_primary")
        .eq("vendor_id", vendorId)
        .order("is_primary", { ascending: false })
        .order("name"),
      supabase
        .schema("core")
        .from("addresses")
        .select(
          "type, street, street2, postal_code, city, region, country_code, attention, company_name",
        )
        .eq("entity_type", "vendor")
        .eq("entity_id", vendorId),
      loadTenantTaxIdOverrides(supabase),
      loadPartySchemaCustomFields(supabase, "vendors", "vendor", vendorId),
    ]);

  const contactRows = (contacts ?? []) as VendorDetailContactRow[];
  const addressRows = (addresses ?? []) as VendorDetailAddressRow[];
  const primaryContact = contactRows.find((row) => row.is_primary) ?? null;

  const editInitial: VendorFormInitial = {
    id: v.id,
    vendor_number: v.vendor_number,
    name: v.name,
    legal_name: v.legal_name,
    status: v.status,
    default_currency_code: v.default_currency_code,
    default_language_code: v.default_language_code,
    vat_id: v.vat_id,
    tax_number: v.tax_number,
    payment_terms: v.payment_terms,
    bank_iban: v.bank_iban,
    bank_bic: v.bank_bic,
    bank_account_holder: v.bank_account_holder,
    created_at: v.created_at,
    addresses: partyAddressRowsToListForm(addressRows),
    primaryContact: primaryContact
      ? {
          id: primaryContact.id,
          name: primaryContact.name,
          email: primaryContact.email,
          phone: primaryContact.phone,
          website: primaryContact.website,
          role: primaryContact.role,
        }
      : null,
    custom_fields: parsePartyCustomFields(v.custom_fields),
  };

  return {
    vendor: v,
    contacts: contactRows,
    addresses: addressRows,
    editInitial,
    taxIdOverrides,
    schemaCustomFields: schemaCustom.defs,
    customFieldValues: schemaCustom.values,
  };
}
