import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import {
  PartnersOverviewClient,
  type PartnersOverviewData,
} from "./PartnersOverviewClient";

type PartyRow = {
  id: string;
  name: string;
  customer_number?: string | null;
  vendor_number?: string | null;
  status: string;
  created_at: string | null;
};

type CustomerContactRow = {
  id: string;
  name: string;
  email: string | null;
  created_at: string | null;
  is_primary: boolean;
  customers: { name: string } | { name: string }[] | null;
};

type VendorContactRow = {
  id: string;
  name: string;
  email: string | null;
  created_at: string | null;
  is_primary: boolean;
  vendors: { name: string } | { name: string }[] | null;
};

type FreeContactRow = {
  id: string;
  name: string;
  email: string | null;
  created_at: string | null;
  organization: string | null;
};

function relName(rel: { name: string } | { name: string }[] | null | undefined): string {
  if (!rel) return "—";
  if (Array.isArray(rel)) return rel[0]?.name ?? "—";
  return rel.name ?? "—";
}

function formatCreatedAt(
  value: string | null | undefined,
  fmt: ReturnType<typeof regionalFormatters> | null,
): string | null {
  if (!value) return null;
  if (!fmt) return value.slice(0, 10);
  try {
    return fmt.date(value);
  } catch {
    return value.slice(0, 10);
  }
}

function isWithin30Days(value: string | null | undefined, cutoffIso: string): boolean {
  if (!value) return false;
  return value.slice(0, 10) >= cutoffIso;
}

export async function PartnersOverviewPanel() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const regionalSettings = profile?.tenant_id
    ? await loadEffectiveRegionalSettings(supabase, profile.tenant_id)
    : null;
  const fmt = regionalSettings ? regionalFormatters(regionalSettings) : null;

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [
    customersRes,
    vendorsRes,
    customerContactsRes,
    vendorContactsRes,
    freeContactsRes,
    recentCustomersRes,
    recentVendorsRes,
    recentCustomerContactsRes,
    recentVendorContactsRes,
    recentFreeContactsRes,
    primaryCustomerContactsRes,
    primaryVendorContactsRes,
  ] = await Promise.all([
    supabase.schema("finance").from("customers").select("id, status, created_at"),
    supabase.schema("finance").from("vendors").select("id, status, created_at"),
    supabase.schema("finance").from("customer_contacts").select("id, email, is_primary"),
    supabase.schema("finance").from("vendor_contacts").select("id, email, is_primary"),
    supabase.schema("finance").from("free_contacts").select("id, email"),
    supabase
      .schema("finance")
      .from("customers")
      .select("id, customer_number, name, status, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .schema("finance")
      .from("vendors")
      .select("id, vendor_number, name, status, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .schema("finance")
      .from("customer_contacts")
      .select("id, name, email, created_at, is_primary, customers(name)")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .schema("finance")
      .from("vendor_contacts")
      .select("id, name, email, created_at, is_primary, vendors(name)")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .schema("finance")
      .from("free_contacts")
      .select("id, name, email, created_at, organization")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase.schema("finance").from("customer_contacts").select("customer_id").eq("is_primary", true),
    supabase.schema("finance").from("vendor_contacts").select("vendor_id").eq("is_primary", true),
  ]);

  const customers = (customersRes.data ?? []) as PartyRow[];
  const vendors = (vendorsRes.data ?? []) as PartyRow[];
  const customerContacts = customerContactsRes.data ?? [];
  const vendorContacts = vendorContactsRes.data ?? [];
  const freeContacts = freeContactsRes.data ?? [];

  const customersWithPrimary = new Set(
    (primaryCustomerContactsRes.data ?? []).map((row) => String(row.customer_id)),
  );
  const vendorsWithPrimary = new Set(
    (primaryVendorContactsRes.data ?? []).map((row) => String(row.vendor_id)),
  );

  const missingPrimaryContact: PartnersOverviewData["missingPrimaryContact"] = [
    ...customers
      .filter((row) => !customersWithPrimary.has(row.id))
      .slice(0, 8)
      .map((row) => ({
        id: row.id,
        partyType: "customer" as const,
        label: row.name,
        number: row.customer_number ?? null,
        href: Routes.finance.customer(row.id),
      })),
    ...vendors
      .filter((row) => !vendorsWithPrimary.has(row.id))
      .slice(0, 8)
      .map((row) => ({
        id: row.id,
        partyType: "vendor" as const,
        label: row.name,
        number: row.vendor_number ?? null,
        href: Routes.finance.vendor(row.id),
      })),
  ].slice(0, 8);

  const recentContacts = [
    ...((recentCustomerContactsRes.data ?? []) as CustomerContactRow[]).map((row) => ({
      id: row.id,
      partyType: "customer" as const,
      name: row.name,
      partyLabel: relName(row.customers),
      email: row.email,
      createdAt: formatCreatedAt(row.created_at, fmt),
      sortKey: row.created_at ?? "",
      href: Routes.finance.contact("customer", row.id),
    })),
    ...((recentVendorContactsRes.data ?? []) as VendorContactRow[]).map((row) => ({
      id: row.id,
      partyType: "vendor" as const,
      name: row.name,
      partyLabel: relName(row.vendors),
      email: row.email,
      createdAt: formatCreatedAt(row.created_at, fmt),
      sortKey: row.created_at ?? "",
      href: Routes.finance.contact("vendor", row.id),
    })),
    ...((recentFreeContactsRes.data ?? []) as FreeContactRow[]).map((row) => ({
      id: row.id,
      partyType: "free" as const,
      name: row.name,
      partyLabel: row.organization ?? "—",
      email: row.email,
      createdAt: formatCreatedAt(row.created_at, fmt),
      sortKey: row.created_at ?? "",
      href: Routes.finance.contact("free", row.id),
    })),
  ]
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
    .slice(0, 8)
    .map(({ sortKey: _sortKey, ...row }) => row);

  const contactsMissingEmail =
    customerContacts.filter((row) => !row.email?.trim()).length +
    vendorContacts.filter((row) => !row.email?.trim()).length +
    freeContacts.filter((row) => !row.email?.trim()).length;

  const primaryContactsCount =
    customerContacts.filter((row) => row.is_primary).length +
    vendorContacts.filter((row) => row.is_primary).length;

  const partnersAdded30d =
    customers.filter((row) => isWithin30Days(row.created_at, thirtyDaysAgo)).length +
    vendors.filter((row) => isWithin30Days(row.created_at, thirtyDaysAgo)).length;

  const data: PartnersOverviewData = {
    customersTotal: customers.length,
    customersActive: customers.filter((row) => row.status === "active").length,
    vendorsTotal: vendors.length,
    vendorsActive: vendors.filter((row) => row.status === "active").length,
    contactsTotal: customerContacts.length + vendorContacts.length + freeContacts.length,
    primaryContactsCount,
    contactsMissingEmail,
    partnersAdded30d,
    recentCustomers: ((recentCustomersRes.data ?? []) as PartyRow[]).map((row) => ({
      id: row.id,
      label: row.name,
      number: row.customer_number ?? null,
      status: row.status,
      createdAt: formatCreatedAt(row.created_at, fmt),
    })),
    recentVendors: ((recentVendorsRes.data ?? []) as PartyRow[]).map((row) => ({
      id: row.id,
      label: row.name,
      number: row.vendor_number ?? null,
      status: row.status,
      createdAt: formatCreatedAt(row.created_at, fmt),
    })),
    recentContacts,
    missingPrimaryContact,
  };

  return <PartnersOverviewClient data={data} />;
}
