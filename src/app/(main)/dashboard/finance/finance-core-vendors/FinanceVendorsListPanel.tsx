import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { loadVendorDetailPayload } from "@/lib/finance/load-vendor-detail.server";
import { parsePartnersVendorsHubParams } from "@/lib/finance/partners-vendors-hub-url";
import { loadVendorViewById } from "@/lib/finance/party-view-data.server";
import { loadEntityDocumentMenuCapabilities } from "@/lib/documents/load-entity-document-menu-capabilities.server";
import { FinanceVendorsClient, type VendorListRow } from "./FinanceVendorsClient";

type FinanceVendorRow = {
  id: string;
  vendor_number: string | null;
  name: string;
  vat_id: string | null;
  status: string;
  email: string | null;
  phone: string | null;
  website: string | null;
};

type PrimaryContactRow = {
  id: string;
  vendor_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string | null;
};

export async function FinanceVendorsListPanel({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
} = {}) {
  const raw = searchParams ? await searchParams : {};
  const flat = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [
      key,
      typeof value === "string" ? value : undefined,
    ]),
  );
  const hubParams = parsePartnersVendorsHubParams(flat);
  const ok = flat.ok;
  const error = flat.error;

  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);

  const [{ data }, vendorViewById] = await Promise.all([
    supabase
      .schema("finance")
      .from("vendors")
      .select("id, vendor_number, name, vat_id, status, email, phone, website")
      .order("name", { ascending: true }),
    loadVendorViewById(supabase),
  ]);

  const vendorRows = (data ?? []) as FinanceVendorRow[];
  const vendorIds = vendorRows.map((v) => v.id);

  let contactsByVendor = new Map<string, PrimaryContactRow>();
  if (vendorIds.length > 0) {
    const { data: contacts } = await supabase
      .schema("finance")
      .from("vendor_contacts")
      .select("id, vendor_id, name, email, phone, role")
      .in("vendor_id", vendorIds)
      .eq("is_primary", true);

    for (const c of (contacts ?? []) as PrimaryContactRow[]) {
      contactsByVendor.set(c.vendor_id, c);
    }
  }

  const vendors: VendorListRow[] = vendorRows.map((v) => {
    const contact = contactsByVendor.get(v.id);
    return {
      id: v.id,
      vendor_number: v.vendor_number,
      name: v.name,
      vat_id: v.vat_id,
      status: v.status,
      email: v.email,
      phone: v.phone,
      website: v.website,
      primary_contact_id: contact?.id ?? null,
      primary_contact_name: contact?.name ?? null,
      primary_contact_role: contact?.role ?? null,
      primary_contact_email: contact?.email ?? null,
      primary_contact_phone: contact?.phone ?? null,
    };
  });

  const selectedDetail =
    hubParams.vendorId && vendorIds.includes(hubParams.vendorId)
      ? await loadVendorDetailPayload(supabase, hubParams.vendorId)
      : null;

  const documentMenuCapabilities = await loadEntityDocumentMenuCapabilities(supabase);

  return (
    <FinanceVendorsClient
      vendors={vendors}
      vendorViewById={vendorViewById}
      canWrite={canWrite}
      ok={ok}
      error={error}
      documentMenuCapabilities={documentMenuCapabilities}
      hubParams={hubParams}
      selectedDetail={selectedDetail}
    />
  );
}
