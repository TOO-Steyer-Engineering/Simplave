import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ContactDetailData } from "@/lib/finance/contact-book";
import { loadContactDetail } from "@/lib/finance/contact-detail.server";

export type ContactDetailPartyOption = {
  id: string;
  name: string;
};

export type ContactDetailPayload = {
  contact: ContactDetailData;
  customers: ContactDetailPartyOption[];
  vendors: ContactDetailPartyOption[];
};

export async function loadContactDetailPayload(
  supabase: SupabaseClient,
  partyType: string,
  contactId: string,
  options?: { includePartyOptions?: boolean },
): Promise<ContactDetailPayload | null> {
  const contact = await loadContactDetail(supabase, partyType, contactId);
  if (!contact) return null;

  if (!options?.includePartyOptions) {
    return { contact, customers: [], vendors: [] };
  }

  const [{ data: customers }, { data: vendors }] = await Promise.all([
    supabase.schema("finance").from("customers").select("id, name").order("name"),
    supabase.schema("finance").from("vendors").select("id, name").order("name"),
  ]);

  return {
    contact,
    customers: (customers ?? []).map((c) => ({
      id: c.id as string,
      name: c.name as string,
    })),
    vendors: (vendors ?? []).map((v) => ({
      id: v.id as string,
      name: v.name as string,
    })),
  };
}
