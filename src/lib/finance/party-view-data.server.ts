import type { SupabaseClient } from "@supabase/supabase-js";
import type { CustomerFormInitial } from "@/components/finance/CustomerFormDialog";
import type { VendorFormInitial } from "@/components/finance/VendorFormDialog";
import { partyAddressRowsToListForm } from "@/lib/finance/party-address";
import { parsePartyCustomFields } from "@/lib/finance/party-custom-fields";

type AddressDbRow = {
  entity_id: string;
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

async function buildCustomerViewByIdMap(
  supabase: SupabaseClient,
  customerIds: string[],
): Promise<Record<string, CustomerFormInitial>> {
  const uniqueIds = [...new Set(customerIds.filter(Boolean))];
  if (uniqueIds.length === 0) return {};

  const { data: customers } = await supabase
    .schema("finance")
    .from("customers")
    .select(
      "id, customer_number, name, legal_name, vat_id, tax_number, payment_terms, default_currency_code, default_language_code, site_id, status, custom_fields",
    )
    .in("id", uniqueIds);

  const ids = (customers ?? []).map((c) => c.id as string);
  if (ids.length === 0) return {};

  const [{ data: customerAddressRows }, { data: customerPrimaryContacts }] = await Promise.all([
    supabase
      .schema("core")
      .from("addresses")
      .select("entity_id, type, street, street2, postal_code, city, region, country_code, attention, company_name")
      .eq("entity_type", "customer")
      .in("entity_id", ids),
    supabase
      .schema("finance")
      .from("customer_contacts")
      .select("id, customer_id, name, email, phone, website, role")
      .eq("is_primary", true)
      .in("customer_id", ids),
  ]);

  const addressesById = new Map<string, AddressDbRow[]>();
  for (const row of (customerAddressRows ?? []) as AddressDbRow[]) {
    const list = addressesById.get(row.entity_id) ?? [];
    list.push(row);
    addressesById.set(row.entity_id, list);
  }

  const primaryById = new Map(
    (customerPrimaryContacts ?? []).map((row) => [
      row.customer_id as string,
      {
        id: row.id as string,
        name: row.name as string,
        email: (row.email as string | null) ?? null,
        phone: (row.phone as string | null) ?? null,
        website: (row.website as string | null) ?? null,
        role: (row.role as string | null) ?? null,
      },
    ]),
  );

  return Object.fromEntries(
    (customers ?? []).map((c) => {
      const id = c.id as string;
      const primaryContact = primaryById.get(id) ?? null;
      return [
        id,
        {
          id,
          name: c.name as string,
          legal_name: (c.legal_name as string | null) ?? null,
          customer_number: (c.customer_number as string | null) ?? null,
          vat_id: (c.vat_id as string | null) ?? null,
          tax_number: (c.tax_number as string | null) ?? null,
          payment_terms: (c.payment_terms as string | null) ?? null,
          status: c.status as string,
          default_currency_code: (c.default_currency_code as string | null) ?? null,
          default_language_code: (c.default_language_code as string | null) ?? null,
          site_id: (c.site_id as string | null) ?? null,
          addresses: partyAddressRowsToListForm(addressesById.get(id) ?? []),
          primaryContact,
          custom_fields: parsePartyCustomFields(c.custom_fields),
        } satisfies CustomerFormInitial,
      ];
    }),
  );
}

export async function loadCustomerViewByIds(
  supabase: SupabaseClient,
  customerIds: string[],
): Promise<Record<string, CustomerFormInitial>> {
  return buildCustomerViewByIdMap(supabase, customerIds);
}

export async function loadCustomerViewById(
  supabase: SupabaseClient,
): Promise<Record<string, CustomerFormInitial>> {
  const { data: customers } = await supabase.schema("finance").from("customers").select("id");
  return buildCustomerViewByIdMap(
    supabase,
    (customers ?? []).map((c) => c.id as string),
  );
}

export async function loadVendorViewById(
  supabase: SupabaseClient,
): Promise<Record<string, VendorFormInitial>> {
  const { data: vendors } = await supabase
    .schema("finance")
    .from("vendors")
    .select(
      "id, vendor_number, name, legal_name, status, default_currency_code, default_language_code, vat_id, tax_number, payment_terms, bank_iban, bank_bic, bank_account_holder, created_at, custom_fields",
    );

  const vendorIds = (vendors ?? []).map((v) => v.id as string);
  if (vendorIds.length === 0) return {};

  const [{ data: vendorAddressRows }, { data: vendorPrimaryContacts }] = await Promise.all([
    supabase
      .schema("core")
      .from("addresses")
      .select("entity_id, type, street, street2, postal_code, city, region, country_code, attention, company_name")
      .eq("entity_type", "vendor")
      .in("entity_id", vendorIds),
    supabase
      .schema("finance")
      .from("vendor_contacts")
      .select("id, vendor_id, name, email, phone, website, role")
      .eq("is_primary", true)
      .in("vendor_id", vendorIds),
  ]);

  const addressesById = new Map<string, AddressDbRow[]>();
  for (const row of (vendorAddressRows ?? []) as AddressDbRow[]) {
    const list = addressesById.get(row.entity_id) ?? [];
    list.push(row);
    addressesById.set(row.entity_id, list);
  }

  const primaryById = new Map(
    (vendorPrimaryContacts ?? []).map((row) => [
      row.vendor_id as string,
      {
        id: row.id as string,
        name: row.name as string,
        email: (row.email as string | null) ?? null,
        phone: (row.phone as string | null) ?? null,
        website: (row.website as string | null) ?? null,
        role: (row.role as string | null) ?? null,
      },
    ]),
  );

  return Object.fromEntries(
    (vendors ?? []).map((v) => {
      const id = v.id as string;
      const primaryContact = primaryById.get(id) ?? null;
      return [
        id,
        {
          id,
          vendor_number: (v.vendor_number as string | null) ?? null,
          name: v.name as string,
          legal_name: (v.legal_name as string | null) ?? null,
          status: v.status as string,
          default_currency_code: (v.default_currency_code as string | null) ?? null,
          default_language_code: (v.default_language_code as string | null) ?? null,
          vat_id: (v.vat_id as string | null) ?? null,
          tax_number: (v.tax_number as string | null) ?? null,
          payment_terms: (v.payment_terms as string | null) ?? null,
          bank_iban: (v.bank_iban as string | null) ?? null,
          bank_bic: (v.bank_bic as string | null) ?? null,
          bank_account_holder: (v.bank_account_holder as string | null) ?? null,
          created_at: v.created_at as string,
          addresses: partyAddressRowsToListForm(addressesById.get(id) ?? []),
          primaryContact,
          custom_fields: parsePartyCustomFields(v.custom_fields),
        } satisfies VendorFormInitial,
      ];
    }),
  );
}
