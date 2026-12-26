"use server";

import { createClient } from "@/lib/database/server";
import { revalidatePath } from "next/cache";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { resolveContactNumber } from "@/lib/finance/contact-number";
import type { ContactPartyType } from "@/lib/finance/contact-book";
import { Routes } from "@/lib/routes";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";

async function getTenantId(): Promise<string | null> {
  return resolveEffectiveTenantId();
}

export type ContactDirectoryEntry = {
  id: string;
  source: "customer" | "vendor" | "free";
  name: string;
  email: string | null;
  phone: string | null;
  role: string | null;
  company: string | null;
};

/**
 * Flat list of all known contacts (customer/vendor/free) for the contact picker.
 */
export async function loadContactDirectory(): Promise<ContactDirectoryEntry[]> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const [{ data: customerContacts }, { data: vendorContacts }, { data: freeContacts }, { data: customers }, { data: vendors }] =
    await Promise.all([
      supabase.schema("finance").from("customer_contacts").select("id, customer_id, name, email, phone, role").order("name"),
      supabase.schema("finance").from("vendor_contacts").select("id, vendor_id, name, email, phone, role").order("name"),
      supabase.schema("finance").from("free_contacts").select("id, name, email, phone, role, organization").order("name"),
      supabase.schema("finance").from("customers").select("id, name"),
      supabase.schema("finance").from("vendors").select("id, name"),
    ]);

  const customerNames = new Map((customers ?? []).map((c) => [c.id as string, c.name as string]));
  const vendorNames = new Map((vendors ?? []).map((v) => [v.id as string, v.name as string]));

  const entries: ContactDirectoryEntry[] = [
    ...((customerContacts ?? []) as Array<Record<string, unknown>>).map((c) => ({
      id: c.id as string,
      source: "customer" as const,
      name: c.name as string,
      email: (c.email as string | null) ?? null,
      phone: (c.phone as string | null) ?? null,
      role: (c.role as string | null) ?? null,
      company: customerNames.get(c.customer_id as string) ?? null,
    })),
    ...((vendorContacts ?? []) as Array<Record<string, unknown>>).map((c) => ({
      id: c.id as string,
      source: "vendor" as const,
      name: c.name as string,
      email: (c.email as string | null) ?? null,
      phone: (c.phone as string | null) ?? null,
      role: (c.role as string | null) ?? null,
      company: vendorNames.get(c.vendor_id as string) ?? null,
    })),
    ...((freeContacts ?? []) as Array<Record<string, unknown>>).map((c) => ({
      id: c.id as string,
      source: "free" as const,
      name: c.name as string,
      email: (c.email as string | null) ?? null,
      phone: (c.phone as string | null) ?? null,
      role: (c.role as string | null) ?? null,
      company: (c.organization as string | null) ?? null,
    })),
  ];

  return entries.sort((a, b) => a.name.localeCompare(b.name, "de"));
}

export type CreatePartnerContactInput = {
  partyType: "customer" | "vendor" | "free";
  partyId?: string | null;
  name: string;
  email?: string | null;
  phone?: string | null;
  mobile?: string | null;
  website?: string | null;
  role?: string | null;
  salutation?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  department?: string | null;
  preferred_language_code?: string | null;
  organization?: string | null;
  notes?: string | null;
  isPrimary?: boolean;
};

function extendedContactColumns(input: CreatePartnerContactInput) {
  return {
    mobile: input.mobile?.trim() || null,
    salutation: input.salutation?.trim() || null,
    first_name: input.first_name?.trim() || null,
    last_name: input.last_name?.trim() || null,
    department: input.department?.trim() || null,
    preferred_language_code: input.preferred_language_code?.trim() || null,
  };
}

export async function createPartnerContact(input: CreatePartnerContactInput) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId();
  if (!tenantId) throw new Error("TENANT_NOT_SET");

  const name = input.name?.trim();
  if (!name) throw new Error("NAME_REQUIRED");

  if (input.partyType === "free") {
    const contactNumber = await resolveContactNumber(supabase, tenantId);
    const { error } = await supabase.schema("finance").from("free_contacts").insert({
      tenant_id: tenantId,
      contact_number: contactNumber,
      name,
      email: input.email?.trim() || null,
      phone: input.phone?.trim() || null,
      website: input.website?.trim() || null,
      role: input.role?.trim() || null,
      organization: input.organization?.trim() || null,
      notes: input.notes?.trim() || null,
    });
    if (error) throw new Error(error.message);
    revalidatePath(Routes.finance.contacts);
    return;
  }

  if (!input.partyId) throw new Error("PARTY_REQUIRED");

  const contactNumber = await resolveContactNumber(supabase, tenantId);

  const row = {
    tenant_id: tenantId,
    contact_number: contactNumber,
    name,
    email: input.email?.trim() || null,
    phone: input.phone?.trim() || null,
    website: input.website?.trim() || null,
    role: input.role?.trim() || null,
    is_primary: input.isPrimary ?? false,
  };

  const table = input.partyType === "customer" ? "customer_contacts" : "vendor_contacts";
  const fkColumn = input.partyType === "customer" ? "customer_id" : "vendor_id";

  if (input.isPrimary) {
    await supabase
      .schema("finance")
      .from(table)
      .update({ is_primary: false })
      .eq(fkColumn, input.partyId)
      .eq("tenant_id", tenantId);
  }

  if (input.partyType === "customer") {
    const { error } = await supabase.schema("finance").from("customer_contacts").insert({
      ...row,
      customer_id: input.partyId,
    });
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.schema("finance").from("vendor_contacts").insert({
      ...row,
      vendor_id: input.partyId,
    });
    if (error) throw new Error(error.message);
  }

  revalidatePath(Routes.finance.contacts);
  revalidatePath(Routes.finance.customers);
  revalidatePath(Routes.finance.vendors);
}

export type UpdatePartnerContactInput = {
  /** Aktueller Typ vor der Bearbeitung (für Umzug zwischen Tabellen). */
  originalPartyType: ContactPartyType;
  partyType: ContactPartyType;
  partyId?: string | null;
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  role?: string | null;
  organization?: string | null;
  notes?: string | null;
  isPrimary?: boolean;
};

type StoredContactRow = {
  id: string;
  tenant_id: string;
  contact_number: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  role: string | null;
  customer_id?: string;
  vendor_id?: string;
  organization?: string | null;
  notes?: string | null;
  is_primary?: boolean;
  salutation?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  mobile?: string | null;
  department?: string | null;
  preferred_language_code?: string | null;
};

const CONTACT_SELECT =
  "id, tenant_id, contact_number, name, email, phone, website, role, salutation, first_name, last_name, mobile, department, notes, preferred_language_code";

async function loadStoredContact(
  supabase: Awaited<ReturnType<typeof createClient>>,
  partyType: ContactPartyType,
  id: string,
  tenantId: string,
): Promise<StoredContactRow | null> {
  if (partyType === "free") {
    const { data, error } = await supabase
      .schema("finance")
      .from("free_contacts")
      .select(`${CONTACT_SELECT}, organization`)
      .eq("id", id)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data as StoredContactRow | null;
  }

  const table = partyType === "customer" ? "customer_contacts" : "vendor_contacts";
  const fkColumn = partyType === "customer" ? "customer_id" : "vendor_id";
  const { data, error } = await supabase
    .schema("finance")
    .from(table)
    .select(`${CONTACT_SELECT}, ${fkColumn}, is_primary`)
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as StoredContactRow | null;
}

async function clearPrimaryForParty(
  supabase: Awaited<ReturnType<typeof createClient>>,
  partyType: "customer" | "vendor",
  partyId: string,
  tenantId: string,
  excludeId?: string,
) {
  const table = partyType === "customer" ? "customer_contacts" : "vendor_contacts";
  const fkColumn = partyType === "customer" ? "customer_id" : "vendor_id";
  let query = supabase
    .schema("finance")
    .from(table)
    .update({ is_primary: false })
    .eq(fkColumn, partyId)
    .eq("tenant_id", tenantId);
  if (excludeId) query = query.neq("id", excludeId);
  await query;
}

function extendedColumnsFromStored(stored: StoredContactRow) {
  return {
    salutation: stored.salutation ?? null,
    first_name: stored.first_name ?? null,
    last_name: stored.last_name ?? null,
    mobile: stored.mobile ?? null,
    department: stored.department ?? null,
    preferred_language_code: stored.preferred_language_code ?? null,
  };
}

export async function updatePartnerContact(input: UpdatePartnerContactInput) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId();
  if (!tenantId) throw new Error("TENANT_NOT_SET");

  const name = input.name?.trim();
  if (!name) throw new Error("NAME_REQUIRED");

  const targetPartyId = input.partyType === "free" ? null : input.partyId?.trim() || null;
  if (input.partyType !== "free" && !targetPartyId) throw new Error("PARTY_REQUIRED");

  const row = {
    name,
    email: input.email?.trim() || null,
    phone: input.phone?.trim() || null,
    website: input.website?.trim() || null,
    role: input.role?.trim() || null,
  };

  const stored = await loadStoredContact(supabase, input.originalPartyType, input.id, tenantId);
  if (!stored) throw new Error("CONTACT_NOT_FOUND");

  const sourcePartyId =
    input.originalPartyType === "customer"
      ? stored.customer_id ?? null
      : input.originalPartyType === "vendor"
        ? stored.vendor_id ?? null
        : null;

  const assignmentUnchanged =
    input.partyType === input.originalPartyType &&
    (input.partyType === "free" || targetPartyId === sourcePartyId);

  if (assignmentUnchanged) {
    if (input.partyType === "free") {
      const { error } = await supabase
        .schema("finance")
        .from("free_contacts")
        .update({
          ...row,
          organization: input.organization?.trim() || null,
          notes: input.notes?.trim() || null,
        })
        .eq("id", input.id)
        .eq("tenant_id", tenantId);
      if (error) throw new Error(error.message);
    } else {
      const table = input.partyType === "customer" ? "customer_contacts" : "vendor_contacts";
      const partyId = targetPartyId!;

      if (input.isPrimary) {
        await clearPrimaryForParty(supabase, input.partyType, partyId, tenantId, input.id);
      }

      const { error } = await supabase
        .schema("finance")
        .from(table)
        .update({ ...row, is_primary: input.isPrimary ?? false })
        .eq("id", input.id)
        .eq("tenant_id", tenantId);
      if (error) throw new Error(error.message);
    }
  } else if (
    input.partyType === input.originalPartyType &&
    input.partyType !== "free" &&
    targetPartyId
  ) {
    const table = input.partyType === "customer" ? "customer_contacts" : "vendor_contacts";
    const fkColumn = input.partyType === "customer" ? "customer_id" : "vendor_id";

    if (input.isPrimary) {
      await clearPrimaryForParty(supabase, input.partyType, targetPartyId, tenantId, input.id);
    }

    const { error } = await supabase
      .schema("finance")
      .from(table)
      .update({
        ...row,
        [fkColumn]: targetPartyId,
        is_primary: input.isPrimary ?? false,
      })
      .eq("id", input.id)
      .eq("tenant_id", tenantId);
    if (error) throw new Error(error.message);
  } else {
    const extended = extendedColumnsFromStored(stored);
    const contactNumber = stored.contact_number;

    if (input.originalPartyType === "free") {
      const { error: deleteError } = await supabase
        .schema("finance")
        .from("free_contacts")
        .delete()
        .eq("id", input.id)
        .eq("tenant_id", tenantId);
      if (deleteError) throw new Error(deleteError.message);
    } else {
      const table =
        input.originalPartyType === "customer" ? "customer_contacts" : "vendor_contacts";
      const { error: deleteError } = await supabase
        .schema("finance")
        .from(table)
        .delete()
        .eq("id", input.id)
        .eq("tenant_id", tenantId);
      if (deleteError) throw new Error(deleteError.message);
    }

    if (input.partyType === "free") {
      const { error } = await supabase.schema("finance").from("free_contacts").insert({
        tenant_id: tenantId,
        contact_number: contactNumber,
        ...row,
        ...extended,
        organization: input.organization?.trim() || null,
        notes: input.notes?.trim() || null,
      });
      if (error) throw new Error(error.message);
    } else {
      const table = input.partyType === "customer" ? "customer_contacts" : "vendor_contacts";
      const fkColumn = input.partyType === "customer" ? "customer_id" : "vendor_id";
      const partyId = targetPartyId!;

      if (input.isPrimary) {
        await clearPrimaryForParty(supabase, input.partyType, partyId, tenantId);
      }

      const { error } = await supabase.schema("finance").from(table).insert({
        tenant_id: tenantId,
        contact_number: contactNumber,
        [fkColumn]: partyId,
        ...row,
        ...extended,
        notes: stored.notes ?? null,
        is_primary: input.isPrimary ?? false,
      });
      if (error) throw new Error(error.message);
    }
  }

  revalidatePath(Routes.finance.contacts);
  revalidatePath(Routes.finance.contact(input.originalPartyType, input.id));
  if (input.partyType !== input.originalPartyType) {
    revalidatePath(Routes.finance.contact(input.partyType, input.id));
  }
  revalidatePath(Routes.finance.customers);
  revalidatePath(Routes.finance.vendors);
}
