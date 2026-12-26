import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CustomerFormInitial } from "@/components/finance/CustomerFormDialog";
import { partyAddressRowsToListForm } from "@/lib/finance/party-address";
import { parsePartyCustomFields } from "@/lib/finance/party-custom-fields";
import {
  loadPartySchemaCustomFields,
  loadTenantTaxIdOverrides,
  type PartySchemaCustomFieldDef,
  type PartyTaxIdOverrideRow,
} from "@/lib/finance/party-custom-field-values.server";

export type CustomerDetailCustomerRow = {
  id: string;
  tenant_id: string;
  customer_number: string | null;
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
  site_id: string | null;
  status: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  custom_fields: unknown;
};

export type CustomerDetailAddressRow = {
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

export type CustomerDetailContactRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  role: string | null;
  is_primary: boolean;
};

export type CustomerDetailPayload = {
  customer: CustomerDetailCustomerRow;
  contacts: CustomerDetailContactRow[];
  addresses: CustomerDetailAddressRow[];
  siteName: string | null;
  editInitial: CustomerFormInitial;
  taxIdOverrides: PartyTaxIdOverrideRow[];
  schemaCustomFields: PartySchemaCustomFieldDef[];
  customFieldValues: Record<string, string>;
};

export async function loadCustomerDetailPayload(
  supabase: SupabaseClient,
  customerId: string,
): Promise<CustomerDetailPayload | null> {
  const { data: customer, error } = await supabase
    .schema("finance")
    .from("customers")
    .select(
      "id, tenant_id, customer_number, name, legal_name, vat_id, tax_number, tax_domicile_country_code, tax_id_1, tax_id_2, tax_id_3, tax_id_4, payment_terms, default_currency_code, default_language_code, site_id, status, email, phone, website, custom_fields",
    )
    .eq("id", customerId)
    .single();

  if (error || !customer) return null;

  const c = customer as unknown as CustomerDetailCustomerRow;

  const [
    { data: contacts },
    { data: addresses },
    siteRes,
    taxIdOverrides,
    schemaCustom,
  ] = await Promise.all([
    supabase
      .schema("finance")
      .from("customer_contacts")
      .select("id, name, email, phone, website, role, is_primary")
      .eq("customer_id", customerId)
      .order("is_primary", { ascending: false })
      .order("name"),
    supabase
      .schema("core")
      .from("addresses")
      .select(
        "type, street, street2, postal_code, city, region, country_code, attention, company_name",
      )
      .eq("entity_type", "customer")
      .eq("entity_id", customerId),
    c.site_id
      ? supabase.schema("core").from("sites").select("name").eq("id", c.site_id).maybeSingle()
      : Promise.resolve({ data: null }),
    loadTenantTaxIdOverrides(supabase),
    loadPartySchemaCustomFields(supabase, "customers", "customer", customerId),
  ]);

  const contactRows = (contacts ?? []) as CustomerDetailContactRow[];
  const addressRows = (addresses ?? []) as CustomerDetailAddressRow[];
  const siteName = (siteRes?.data as { name: string } | null)?.name ?? null;

  const primaryContact = contactRows.find((row) => row.is_primary) ?? null;
  const editInitial: CustomerFormInitial = {
    id: c.id,
    name: c.name,
    legal_name: c.legal_name,
    customer_number: c.customer_number,
    vat_id: c.vat_id,
    tax_number: c.tax_number,
    payment_terms: c.payment_terms,
    status: c.status,
    default_currency_code: c.default_currency_code,
    default_language_code: c.default_language_code,
    site_id: c.site_id,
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
    custom_fields: parsePartyCustomFields(c.custom_fields),
  };

  return {
    customer: c,
    contacts: contactRows,
    addresses: addressRows,
    siteName,
    editInitial,
    taxIdOverrides,
    schemaCustomFields: schemaCustom.defs,
    customFieldValues: schemaCustom.values,
  };
}
