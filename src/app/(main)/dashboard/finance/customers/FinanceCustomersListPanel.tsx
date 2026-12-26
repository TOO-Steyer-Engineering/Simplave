import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { partnerContactToDetail } from "@/lib/finance/contact-book";
import type { ContactDetailData } from "@/lib/finance/contact-book";
import { loadCustomerDetailPayload } from "@/lib/finance/load-customer-detail.server";
import { parsePartnersCustomersHubParams } from "@/lib/finance/partners-customers-hub-url";
import { loadCustomerViewById } from "@/lib/finance/party-view-data.server";
import { loadFinanceDocumentCreateOptions } from "@/lib/finance/load-finance-document-create-options.server";
import { loadEntityDocumentMenuCapabilities } from "@/lib/documents/load-entity-document-menu-capabilities.server";
import FinanceCustomersClient, { type CustomerListRow } from "./FinanceCustomersClient";

type FinanceCustomerRow = {
  id: string;
  customer_number: string | null;
  name: string;
  vat_id: string | null;
  status: string;
  email: string | null;
  phone: string | null;
  website: string | null;
};

type PrimaryContactRow = {
  id: string;
  customer_id: string;
  contact_number: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  role: string | null;
};

export async function FinanceCustomersListPanel({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const hubParams = parsePartnersCustomersHubParams(sp);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);

  const [{ data: customers, error }, customerViewById] = await Promise.all([
    supabase
      .schema("finance")
      .from("customers")
      .select("id, customer_number, name, vat_id, status, email, phone, website")
      .order("name", { ascending: true }),
    loadCustomerViewById(supabase),
  ]);

  const customerRows = (customers ?? []) as FinanceCustomerRow[];
  const customerIds = customerRows.map((c) => c.id);

  let contactsByCustomer = new Map<string, PrimaryContactRow>();
  const contactViewById: Record<string, ContactDetailData> = {};
  if (customerIds.length > 0) {
    const { data: contacts } = await supabase
      .schema("finance")
      .from("customer_contacts")
      .select("id, customer_id, contact_number, name, email, phone, website, role")
      .in("customer_id", customerIds)
      .eq("is_primary", true);

    for (const c of (contacts ?? []) as PrimaryContactRow[]) {
      contactsByCustomer.set(c.customer_id, c);
      const customer = customerRows.find((row) => row.id === c.customer_id);
      contactViewById[c.id] = partnerContactToDetail({
        id: c.id,
        partyType: "customer",
        partyId: c.customer_id,
        partyName: customer?.name ?? null,
        contactNumber: c.contact_number,
        name: c.name,
        email: c.email,
        phone: c.phone,
        website: c.website,
        role: c.role,
      });
    }
  }

  const rows: CustomerListRow[] = customerRows.map((c) => {
    const contact = contactsByCustomer.get(c.id);
    return {
      id: c.id,
      customer_number: c.customer_number,
      name: c.name,
      vat_id: c.vat_id,
      status: c.status,
      email: c.email,
      phone: c.phone,
      website: c.website,
      primary_contact_id: contact?.id ?? null,
      primary_contact_name: contact?.name ?? null,
      primary_contact_role: contact?.role ?? null,
      primary_contact_email: contact?.email ?? null,
      primary_contact_phone: contact?.phone ?? null,
    };
  });

  const selectedDetail =
    hubParams.customerId && customerIds.includes(hubParams.customerId)
      ? await loadCustomerDetailPayload(supabase, hubParams.customerId)
      : null;

  const [createOptions, documentMenuCapabilities] = await Promise.all([
    loadFinanceDocumentCreateOptions(supabase, {
      customers: true,
      offers: true,
      orders: true,
      invoices: true,
    }),
    loadEntityDocumentMenuCapabilities(supabase),
  ]);

  return (
    <FinanceCustomersClient
      customers={rows}
      customerViewById={customerViewById}
      contactViewById={contactViewById}
      canWrite={canWrite}
      error={error?.message}
      createOptions={createOptions}
      documentMenuCapabilities={documentMenuCapabilities}
      hubParams={hubParams}
      selectedDetail={selectedDetail}
    />
  );
}
