import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isContactPartyType,
  type ContactDetailData,
} from "@/lib/finance/contact-book";

export { contactBookRowToDetail, partnerContactToDetail } from "@/lib/finance/contact-book";

export async function loadContactDetail(
  supabase: SupabaseClient,
  partyType: string,
  contactId: string,
): Promise<ContactDetailData | null> {
  if (!isContactPartyType(partyType)) return null;

  if (partyType === "free") {
    const { data } = await supabase
      .schema("finance")
      .from("free_contacts")
      .select("id, contact_number, name, email, phone, website, role, organization, notes")
      .eq("id", contactId)
      .maybeSingle();
    if (!data) return null;
    return {
      id: data.id as string,
      partyType: "free",
      partyId: null,
      partyName: null,
      contactNumber: (data.contact_number as string | null) ?? null,
      name: data.name as string,
      email: (data.email as string | null) ?? null,
      phone: (data.phone as string | null) ?? null,
      website: (data.website as string | null) ?? null,
      role: (data.role as string | null) ?? null,
      organization: (data.organization as string | null) ?? null,
      notes: (data.notes as string | null) ?? null,
      isPrimary: false,
    };
  }

  const table = partyType === "customer" ? "customer_contacts" : "vendor_contacts";
  const fkColumn = partyType === "customer" ? "customer_id" : "vendor_id";
  const partyTable = partyType === "customer" ? "customers" : "vendors";

  const { data } = await supabase
    .schema("finance")
    .from(table)
    .select(`id, contact_number, name, email, phone, website, role, is_primary, ${fkColumn}`)
    .eq("id", contactId)
    .maybeSingle();

  if (!data) return null;

  const partyId = (data as Record<string, unknown>)[fkColumn] as string;
  const { data: party } = await supabase
    .schema("finance")
    .from(partyTable)
    .select("name")
    .eq("id", partyId)
    .maybeSingle();

  return {
    id: data.id as string,
    partyType,
    partyId,
    partyName: (party?.name as string | null) ?? null,
    contactNumber: (data.contact_number as string | null) ?? null,
    name: data.name as string,
    email: (data.email as string | null) ?? null,
    phone: (data.phone as string | null) ?? null,
    website: (data.website as string | null) ?? null,
    role: (data.role as string | null) ?? null,
    organization: null,
    notes: null,
    isPrimary: Boolean(data.is_primary),
  };
}
