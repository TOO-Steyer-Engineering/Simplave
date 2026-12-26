import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead, hasAnyPermission } from "@/lib/permissions/requirePermission";
import type { CustomerFormInitial } from "@/components/finance/CustomerFormDialog";
import type { VendorFormInitial } from "@/components/finance/VendorFormDialog";
import { partyAddressRowsToListForm } from "@/lib/finance/party-address";
import { parsePartyCustomFields } from "@/lib/finance/party-custom-fields";
import { loadContactDetailPayload } from "@/lib/finance/load-contact-detail.server";
import { parsePartnersContactsHubParams } from "@/lib/finance/partners-contacts-hub-url";
import {
  FinanceContactsClient,
  type ContactBookRow,
} from "./FinanceContactsClient";
import { loadEntityDocumentMenuCapabilities } from "@/lib/documents/load-entity-document-menu-capabilities.server";
import { loadFinanceDocumentCreateOptions } from "@/lib/finance/load-finance-document-create-options.server";

type CustomerContactRow = {
  id: string;
  contact_number: string | null;
  customer_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  role: string | null;
  is_primary: boolean;
};

type VendorContactRow = {
  id: string;
  contact_number: string | null;
  vendor_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  role: string | null;
  is_primary: boolean;
};

type FreeContactRow = {
  id: string;
  contact_number: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  role: string | null;
  organization: string | null;
  notes: string | null;
};

export async function FinanceContactsListPanel({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const hubParams = parsePartnersContactsHubParams(sp);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);

  const [
    { data: customerContacts },
    { data: vendorContacts },
    { data: freeContacts },
    { data: customers },
    { data: vendors },
  ] = await Promise.all([
    supabase
      .schema("finance")
      .from("customer_contacts")
      .select("id, contact_number, customer_id, name, email, phone, website, role, is_primary")
      .order("name"),
    supabase
      .schema("finance")
      .from("vendor_contacts")
      .select("id, contact_number, vendor_id, name, email, phone, website, role, is_primary")
      .order("name"),
    supabase
      .schema("finance")
      .from("free_contacts")
      .select("id, contact_number, name, email, phone, website, role, organization, notes")
      .order("name"),
    supabase
      .schema("finance")
      .from("customers")
      .select(
        "id, customer_number, name, legal_name, vat_id, tax_number, payment_terms, default_currency_code, default_language_code, site_id, status, custom_fields",
      )
      .order("name"),
    supabase
      .schema("finance")
      .from("vendors")
      .select(
        "id, vendor_number, name, legal_name, status, default_currency_code, default_language_code, vat_id, tax_number, payment_terms, bank_iban, bank_bic, bank_account_holder, created_at, custom_fields",
      )
      .order("name"),
  ]);

  const customerIds = (customers ?? []).map((c) => c.id as string);
  const vendorIds = (vendors ?? []).map((v) => v.id as string);

  const [
    { data: customerAddressRows },
    { data: vendorAddressRows },
    { data: customerPrimaryContacts },
    { data: vendorPrimaryContacts },
  ] = await Promise.all([
    customerIds.length > 0
      ? supabase
          .schema("core")
          .from("addresses")
          .select("entity_id, type, street, street2, postal_code, city, region, country_code, attention, company_name")
          .eq("entity_type", "customer")
          .in("entity_id", customerIds)
      : Promise.resolve({ data: [] }),
    vendorIds.length > 0
      ? supabase
          .schema("core")
          .from("addresses")
          .select("entity_id, type, street, street2, postal_code, city, region, country_code, attention, company_name")
          .eq("entity_type", "vendor")
          .in("entity_id", vendorIds)
      : Promise.resolve({ data: [] }),
    customerIds.length > 0
      ? supabase
          .schema("finance")
          .from("customer_contacts")
          .select("customer_id, name, email, phone, role")
          .eq("is_primary", true)
          .in("customer_id", customerIds)
      : Promise.resolve({ data: [] }),
    vendorIds.length > 0
      ? supabase
          .schema("finance")
          .from("vendor_contacts")
          .select("vendor_id, name, email, phone, role")
          .eq("is_primary", true)
          .in("vendor_id", vendorIds)
      : Promise.resolve({ data: [] }),
  ]);

  const customerAddressesById = new Map<string, Array<Record<string, unknown>>>();
  for (const row of (customerAddressRows ?? []) as Array<Record<string, unknown>>) {
    const id = row.entity_id as string;
    const list = customerAddressesById.get(id) ?? [];
    list.push(row);
    customerAddressesById.set(id, list);
  }

  const vendorAddressesById = new Map<string, Array<Record<string, unknown>>>();
  for (const row of (vendorAddressRows ?? []) as Array<Record<string, unknown>>) {
    const id = row.entity_id as string;
    const list = vendorAddressesById.get(id) ?? [];
    list.push(row);
    vendorAddressesById.set(id, list);
  }

  const customerPrimaryById = new Map(
    (customerPrimaryContacts ?? []).map((row) => [
      row.customer_id as string,
      {
        name: row.name as string,
        email: (row.email as string | null) ?? null,
        phone: (row.phone as string | null) ?? null,
        role: (row.role as string | null) ?? null,
      },
    ]),
  );

  const vendorPrimaryById = new Map(
    (vendorPrimaryContacts ?? []).map((row) => [
      row.vendor_id as string,
      {
        name: row.name as string,
        email: (row.email as string | null) ?? null,
        phone: (row.phone as string | null) ?? null,
        role: (row.role as string | null) ?? null,
      },
    ]),
  );

  const customerViewById: Record<string, CustomerFormInitial> = Object.fromEntries(
    (customers ?? []).map((c) => {
      const id = c.id as string;
      const primaryContact = customerPrimaryById.get(id) ?? null;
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
          addresses: partyAddressRowsToListForm(
            (customerAddressesById.get(id) ?? []) as Parameters<typeof partyAddressRowsToListForm>[0],
          ),
          primaryContact,
          custom_fields: parsePartyCustomFields(c.custom_fields),
        } satisfies CustomerFormInitial,
      ];
    }),
  );

  const vendorViewById: Record<string, VendorFormInitial> = Object.fromEntries(
    (vendors ?? []).map((v) => {
      const id = v.id as string;
      const primaryContact = vendorPrimaryById.get(id) ?? null;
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
          addresses: partyAddressRowsToListForm(
            (vendorAddressesById.get(id) ?? []) as Parameters<typeof partyAddressRowsToListForm>[0],
          ),
          primaryContact,
          custom_fields: parsePartyCustomFields(v.custom_fields),
        } satisfies VendorFormInitial,
      ];
    }),
  );

  const customerNames = new Map(
    (customers ?? []).map((c) => [c.id as string, c.name as string]),
  );
  const vendorNames = new Map((vendors ?? []).map((v) => [v.id as string, v.name as string]));

  const contacts: ContactBookRow[] = [
    ...((customerContacts ?? []) as CustomerContactRow[]).map((c) => ({
      id: c.id,
      contactNumber: c.contact_number,
      partyType: "customer" as const,
      partyId: c.customer_id,
      partyName: customerNames.get(c.customer_id) ?? "—",
      organization: null,
      notes: null,
      name: c.name,
      email: c.email,
      phone: c.phone,
      website: c.website,
      role: c.role,
      isPrimary: c.is_primary,
    })),
    ...((vendorContacts ?? []) as VendorContactRow[]).map((c) => ({
      id: c.id,
      contactNumber: c.contact_number,
      partyType: "vendor" as const,
      partyId: c.vendor_id,
      partyName: vendorNames.get(c.vendor_id) ?? "—",
      organization: null,
      notes: null,
      name: c.name,
      email: c.email,
      phone: c.phone,
      website: c.website,
      role: c.role,
      isPrimary: c.is_primary,
    })),
    ...((freeContacts ?? []) as FreeContactRow[]).map((c) => ({
      id: c.id,
      contactNumber: c.contact_number,
      partyType: "free" as const,
      partyId: null,
      partyName: null,
      organization: c.organization,
      notes: c.notes,
      name: c.name,
      email: c.email,
      phone: c.phone,
      website: c.website,
      role: c.role,
      isPrimary: false,
    })),
  ].sort((a, b) => a.name.localeCompare(b.name, "de"));

  const [createOptions, documentMenuCapabilities] = await Promise.all([
    loadFinanceDocumentCreateOptions(supabase, {
      customers: true,
      offers: true,
      orders: true,
      invoices: true,
    }),
    loadEntityDocumentMenuCapabilities(supabase),
  ]);

  const selectedDetail =
    hubParams.contactId && hubParams.partyType
      ? await loadContactDetailPayload(
          supabase,
          hubParams.partyType,
          hubParams.contactId,
          { includePartyOptions: canWrite },
        )
      : null;

  return (
    <FinanceContactsClient
      contacts={contacts}
      customers={(customers ?? []).map((c) => ({ id: c.id as string, name: c.name as string }))}
      vendors={(vendors ?? []).map((v) => ({ id: v.id as string, name: v.name as string }))}
      customerViewById={customerViewById}
      vendorViewById={vendorViewById}
      canWrite={canWrite}
      createOptions={createOptions}
      documentMenuCapabilities={documentMenuCapabilities}
      hubParams={hubParams}
      selectedDetail={selectedDetail}
    />
  );
}
