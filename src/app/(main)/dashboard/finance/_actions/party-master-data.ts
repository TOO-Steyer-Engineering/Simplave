"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/database/server";
import {
  MAX_PARTY_ADDRESSES,
  PARTY_ADDRESS_ENTRY_TYPES,
  type PartyAddressEntryType,
  type PartyEntityType,
} from "@/lib/finance/party-address";
import { resolveContactNumber } from "@/lib/finance/contact-number";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

/**
 * Stammdaten direkt beim Lieferanten/Kunden pflegen: Adressen (core.addresses),
 * Bankverbindungen (finance.party_bank_accounts) und Kontakte (*_contacts).
 */

type Fail = { ok: false; error: string };
type Supabase = Awaited<ReturnType<typeof createClient>>;

export type PartyAddressRecord = {
  id: string;
  type: PartyAddressEntryType;
  company_name: string | null;
  attention: string | null;
  street: string;
  street2: string | null;
  postal_code: string;
  city: string;
  region: string | null;
  country_code: string;
};

export type PartyBankAccountRecord = {
  id: string;
  label: string | null;
  iban: string;
  bic: string | null;
  account_holder: string | null;
  bank_name: string | null;
  currency_code: string | null;
  is_default: boolean;
};

export type PartyContactRecord = {
  id: string;
  name: string;
  salutation: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  role: string | null;
  department: string | null;
  notes: string | null;
  is_primary: boolean;
};

export type PartyMasterData = {
  canWrite: boolean;
  addresses: PartyAddressRecord[];
  bankAccounts: PartyBankAccountRecord[];
  contacts: PartyContactRecord[];
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ADDRESS_ORDER: PartyAddressEntryType[] = ["main", "billing", "shipping", "other"];

function isEntityType(value: unknown): value is PartyEntityType {
  return value === "vendor" || value === "customer";
}

function clean(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed ? trimmed : null;
}

async function context(entityType: unknown, entityId: string, write: boolean) {
  if (!isEntityType(entityType) || !UUID_RE.test(entityId)) return { error: "financeParty.master.invalid" } as const;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: "financeParty.master.forbidden" } as const;
  const perms = write ? ["finance.write", "finance.manage"] : ["finance.read", "finance.write", "finance.manage"];
  if (!(await hasAnyPermission(supabase, perms))) return { error: "financeParty.master.forbidden" } as const;
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", auth.user.id).maybeSingle();
  const tenantId = (profile as { tenant_id?: string } | null)?.tenant_id;
  if (!tenantId) return { error: "financeParty.master.forbidden" } as const;
  return { supabase, tenantId, entityType, entityId } as const;
}

function revalidateParty(entityType: PartyEntityType) {
  revalidatePath(entityType === "vendor" ? Routes.finance.vendors : Routes.finance.customers);
  revalidatePath(Routes.finance.contacts);
}

export async function loadPartyMasterData(
  entityType: PartyEntityType,
  entityId: string,
): Promise<{ ok: true; data: PartyMasterData } | Fail> {
  const ctx = await context(entityType, entityId, false);
  if ("error" in ctx) return { ok: false, error: ctx.error as string };
  const { supabase } = ctx;
  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const contactTable = entityType === "vendor" ? "vendor_contacts" : "customer_contacts";
  const contactKey = entityType === "vendor" ? "vendor_id" : "customer_id";
  const [addresses, banks, contacts] = await Promise.all([
    supabase
      .schema("core")
      .from("addresses")
      .select("id, type, company_name, attention, street, street2, postal_code, city, region, country_code")
      .eq("entity_type", entityType)
      .eq("entity_id", entityId),
    supabase
      .schema("finance")
      .from("party_bank_accounts")
      .select("id, label, iban, bic, account_holder, bank_name, currency_code, is_default")
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .order("is_default", { ascending: false })
      .order("created_at"),
    supabase
      .schema("finance")
      .from(contactTable)
      .select("id, name, salutation, first_name, last_name, email, phone, mobile, role, department, notes, is_primary")
      .eq(contactKey, entityId)
      .order("is_primary", { ascending: false })
      .order("name"),
  ]);
  const addressRows = ((addresses.data ?? []) as PartyAddressRecord[]).sort(
    (a, b) => ADDRESS_ORDER.indexOf(a.type) - ADDRESS_ORDER.indexOf(b.type),
  );
  return {
    ok: true,
    data: {
      canWrite,
      addresses: addressRows,
      bankAccounts: (banks.data ?? []) as PartyBankAccountRecord[],
      contacts: (contacts.data ?? []) as PartyContactRecord[],
    },
  };
}

// ── Adressen ────────────────────────────────────────────────────────────────

export type PartyAddressSaveInput = {
  entityType: PartyEntityType;
  entityId: string;
  id?: string | null;
  type: PartyAddressEntryType;
  company_name?: string | null;
  attention?: string | null;
  street: string;
  street2?: string | null;
  postal_code: string;
  city: string;
  region?: string | null;
  country_code: string;
};

export async function savePartyAddress(input: PartyAddressSaveInput): Promise<{ ok: true } | Fail> {
  const ctx = await context(input.entityType, input.entityId, true);
  if ("error" in ctx) return { ok: false, error: ctx.error as string };
  const { supabase, tenantId } = ctx;
  if (!PARTY_ADDRESS_ENTRY_TYPES.includes(input.type)) return { ok: false, error: "financeParty.master.invalid" };
  const street = clean(input.street);
  const postal = clean(input.postal_code);
  const city = clean(input.city);
  const country = clean(input.country_code)?.toUpperCase() ?? null;
  if (!street || !postal || !city || !country) return { ok: false, error: "financeParty.master.addressRequired" };

  const { data: existing } = await supabase
    .schema("core")
    .from("addresses")
    .select("id, type")
    .eq("entity_type", input.entityType)
    .eq("entity_id", input.entityId);
  const rows = (existing ?? []) as { id: string; type: string }[];
  if (!input.id && rows.length >= MAX_PARTY_ADDRESSES) return { ok: false, error: "financeParty.master.addressLimit" };
  // Haupt-, Rechnungs- und Lieferadresse gibt es je einmal; die bisherige wird zur „sonstigen“.
  if (input.type !== "other") {
    const clash = rows.find((r) => r.type === input.type && r.id !== input.id);
    if (clash) {
      const { error } = await supabase.schema("core").from("addresses").update({ type: "other" }).eq("id", clash.id);
      if (error) return { ok: false, error: "financeParty.master.saveFailed" };
    }
  }

  const row = {
    type: input.type,
    company_name: clean(input.company_name),
    attention: clean(input.attention),
    street,
    street2: clean(input.street2),
    postal_code: postal,
    city,
    region: clean(input.region),
    country_code: country,
  };
  const result = input.id
    ? await supabase.schema("core").from("addresses").update(row).eq("id", input.id).eq("entity_id", input.entityId)
    : await supabase
        .schema("core")
        .from("addresses")
        .insert({ ...row, tenant_id: tenantId, entity_type: input.entityType, entity_id: input.entityId });
  if (result.error) return { ok: false, error: "financeParty.master.saveFailed" };
  revalidateParty(input.entityType);
  return { ok: true };
}

/** Macht eine Adresse zur Hauptadresse; die bisherige Hauptadresse übernimmt deren Art. */
export async function setPartyMainAddress(
  entityType: PartyEntityType,
  entityId: string,
  addressId: string,
): Promise<{ ok: true } | Fail> {
  const ctx = await context(entityType, entityId, true);
  if ("error" in ctx) return { ok: false, error: ctx.error as string };
  const { supabase } = ctx;
  const { data } = await supabase
    .schema("core")
    .from("addresses")
    .select("id, type")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId);
  const rows = (data ?? []) as { id: string; type: string }[];
  const target = rows.find((r) => r.id === addressId);
  if (!target) return { ok: false, error: "financeParty.master.notFound" };
  if (target.type === "main") return { ok: true };
  const currentMain = rows.find((r) => r.type === "main");
  if (currentMain) {
    const { error } = await supabase.schema("core").from("addresses").update({ type: target.type }).eq("id", currentMain.id);
    if (error) return { ok: false, error: "financeParty.master.saveFailed" };
  }
  const { error } = await supabase.schema("core").from("addresses").update({ type: "main" }).eq("id", target.id);
  if (error) return { ok: false, error: "financeParty.master.saveFailed" };
  revalidateParty(entityType);
  return { ok: true };
}

export async function deletePartyAddress(
  entityType: PartyEntityType,
  entityId: string,
  addressId: string,
): Promise<{ ok: true } | Fail> {
  const ctx = await context(entityType, entityId, true);
  if ("error" in ctx) return { ok: false, error: ctx.error as string };
  const { error } = await ctx.supabase
    .schema("core")
    .from("addresses")
    .delete()
    .eq("id", addressId)
    .eq("entity_type", entityType)
    .eq("entity_id", entityId);
  if (error) return { ok: false, error: "financeParty.master.saveFailed" };
  revalidateParty(entityType);
  return { ok: true };
}

// ── Bankverbindungen ─────────────────────────────────────────────────────────

export type PartyBankAccountSaveInput = {
  entityType: PartyEntityType;
  entityId: string;
  id?: string | null;
  label?: string | null;
  iban: string;
  bic?: string | null;
  account_holder?: string | null;
  bank_name?: string | null;
  currency_code?: string | null;
  is_default?: boolean;
};

function normalizeIban(value: string): string {
  return value.replace(/\s+/g, "").toUpperCase();
}

/** Lieferant: Standardkonto zusätzlich in finance.vendors spiegeln (Zahlungsläufe lesen dort). */
async function syncVendorDefaultBank(supabase: Supabase, entityType: PartyEntityType, entityId: string) {
  if (entityType !== "vendor") return;
  const { data } = await supabase
    .schema("finance")
    .from("party_bank_accounts")
    .select("iban, bic, account_holder, is_default")
    .eq("entity_type", "vendor")
    .eq("entity_id", entityId)
    .order("is_default", { ascending: false })
    .order("created_at")
    .limit(1);
  const first = (data?.[0] ?? null) as { iban: string; bic: string | null; account_holder: string | null } | null;
  await supabase
    .schema("finance")
    .from("vendors")
    .update({
      bank_iban: first?.iban ?? null,
      bank_bic: first?.bic ?? null,
      bank_account_holder: first?.account_holder ?? null,
    })
    .eq("id", entityId);
}

async function clearDefaultBank(supabase: Supabase, entityType: PartyEntityType, entityId: string, keepId?: string) {
  let query = supabase
    .schema("finance")
    .from("party_bank_accounts")
    .update({ is_default: false })
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .eq("is_default", true);
  if (keepId) query = query.neq("id", keepId);
  return query;
}

export async function savePartyBankAccount(input: PartyBankAccountSaveInput): Promise<{ ok: true } | Fail> {
  const ctx = await context(input.entityType, input.entityId, true);
  if ("error" in ctx) return { ok: false, error: ctx.error as string };
  const { supabase, tenantId } = ctx;
  const iban = normalizeIban(input.iban ?? "");
  if (iban.length < 8) return { ok: false, error: "financeParty.master.ibanRequired" };

  const { data: existing } = await supabase
    .schema("finance")
    .from("party_bank_accounts")
    .select("id")
    .eq("entity_type", input.entityType)
    .eq("entity_id", input.entityId);
  // Das erste Konto ist automatisch Standard.
  const makeDefault = Boolean(input.is_default) || (existing ?? []).length === 0;
  if (makeDefault) {
    const { error } = await clearDefaultBank(supabase, input.entityType, input.entityId, input.id ?? undefined);
    if (error) return { ok: false, error: "financeParty.master.saveFailed" };
  }
  const row = {
    label: clean(input.label),
    iban,
    bic: clean(input.bic)?.toUpperCase() ?? null,
    account_holder: clean(input.account_holder),
    bank_name: clean(input.bank_name),
    currency_code: clean(input.currency_code)?.toUpperCase() ?? null,
    updated_at: new Date().toISOString(),
    ...(makeDefault ? { is_default: true } : {}),
  };
  const result = input.id
    ? await supabase
        .schema("finance")
        .from("party_bank_accounts")
        .update(row)
        .eq("id", input.id)
        .eq("entity_id", input.entityId)
    : await supabase
        .schema("finance")
        .from("party_bank_accounts")
        .insert({ ...row, tenant_id: tenantId, entity_type: input.entityType, entity_id: input.entityId });
  if (result.error) return { ok: false, error: "financeParty.master.saveFailed" };
  await syncVendorDefaultBank(supabase, input.entityType, input.entityId);
  revalidateParty(input.entityType);
  return { ok: true };
}

export async function setDefaultPartyBankAccount(
  entityType: PartyEntityType,
  entityId: string,
  accountId: string,
): Promise<{ ok: true } | Fail> {
  const ctx = await context(entityType, entityId, true);
  if ("error" in ctx) return { ok: false, error: ctx.error as string };
  const { supabase } = ctx;
  const cleared = await clearDefaultBank(supabase, entityType, entityId, accountId);
  if (cleared.error) return { ok: false, error: "financeParty.master.saveFailed" };
  const { error } = await supabase
    .schema("finance")
    .from("party_bank_accounts")
    .update({ is_default: true, updated_at: new Date().toISOString() })
    .eq("id", accountId)
    .eq("entity_id", entityId);
  if (error) return { ok: false, error: "financeParty.master.saveFailed" };
  await syncVendorDefaultBank(supabase, entityType, entityId);
  revalidateParty(entityType);
  return { ok: true };
}

export async function deletePartyBankAccount(
  entityType: PartyEntityType,
  entityId: string,
  accountId: string,
): Promise<{ ok: true } | Fail> {
  const ctx = await context(entityType, entityId, true);
  if ("error" in ctx) return { ok: false, error: ctx.error as string };
  const { supabase } = ctx;
  const { data: removed, error } = await supabase
    .schema("finance")
    .from("party_bank_accounts")
    .delete()
    .eq("id", accountId)
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .select("is_default");
  if (error) return { ok: false, error: "financeParty.master.saveFailed" };
  // War es das Standardkonto, wird das älteste verbleibende Konto Standard.
  if ((removed as { is_default: boolean }[] | null)?.[0]?.is_default) {
    const { data: rest } = await supabase
      .schema("finance")
      .from("party_bank_accounts")
      .select("id")
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .order("created_at")
      .limit(1);
    const next = (rest?.[0] as { id: string } | undefined)?.id;
    if (next) {
      await supabase.schema("finance").from("party_bank_accounts").update({ is_default: true }).eq("id", next);
    }
  }
  await syncVendorDefaultBank(supabase, entityType, entityId);
  revalidateParty(entityType);
  return { ok: true };
}

// ── Kontakte ────────────────────────────────────────────────────────────────

export type PartyContactSaveInput = {
  entityType: PartyEntityType;
  entityId: string;
  id?: string | null;
  salutation?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  mobile?: string | null;
  role?: string | null;
  department?: string | null;
  notes?: string | null;
  is_primary?: boolean;
};

export async function savePartyContact(input: PartyContactSaveInput): Promise<{ ok: true } | Fail> {
  const ctx = await context(input.entityType, input.entityId, true);
  if ("error" in ctx) return { ok: false, error: ctx.error as string };
  const { supabase, tenantId } = ctx;
  const table = input.entityType === "vendor" ? "vendor_contacts" : "customer_contacts";
  const key = input.entityType === "vendor" ? "vendor_id" : "customer_id";
  const first = clean(input.first_name);
  const last = clean(input.last_name);
  const name = clean(input.name) ?? clean([first, last].filter(Boolean).join(" "));
  if (!name) return { ok: false, error: "financeParty.master.nameRequired" };
  const email = clean(input.email);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "financeParty.master.emailInvalid" };

  if (input.is_primary) {
    let clear = supabase.schema("finance").from(table).update({ is_primary: false }).eq(key, input.entityId);
    if (input.id) clear = clear.neq("id", input.id);
    const { error } = await clear;
    if (error) return { ok: false, error: "financeParty.master.saveFailed" };
  }
  const row = {
    name,
    salutation: clean(input.salutation),
    first_name: first,
    last_name: last,
    email,
    phone: clean(input.phone),
    mobile: clean(input.mobile),
    role: clean(input.role),
    department: clean(input.department),
    notes: clean(input.notes),
    is_primary: Boolean(input.is_primary),
  };
  if (input.id) {
    const { error } = await supabase.schema("finance").from(table).update(row).eq("id", input.id).eq(key, input.entityId);
    if (error) return { ok: false, error: "financeParty.master.saveFailed" };
  } else {
    const { count } = await supabase
      .schema("finance")
      .from(table)
      .select("id", { count: "exact", head: true })
      .eq(key, input.entityId);
    const contactNumber = await resolveContactNumber(supabase, tenantId);
    const { error } = await supabase
      .schema("finance")
      .from(table)
      .insert({
        ...row,
        // Der erste Kontakt ist automatisch Hauptkontakt.
        is_primary: row.is_primary || (count ?? 0) === 0,
        tenant_id: tenantId,
        contact_number: contactNumber,
        [key]: input.entityId,
      });
    if (error) return { ok: false, error: "financeParty.master.saveFailed" };
  }
  revalidateParty(input.entityType);
  return { ok: true };
}

export async function setPrimaryPartyContact(
  entityType: PartyEntityType,
  entityId: string,
  contactId: string,
): Promise<{ ok: true } | Fail> {
  const ctx = await context(entityType, entityId, true);
  if ("error" in ctx) return { ok: false, error: ctx.error as string };
  const { supabase } = ctx;
  const table = entityType === "vendor" ? "vendor_contacts" : "customer_contacts";
  const key = entityType === "vendor" ? "vendor_id" : "customer_id";
  const cleared = await supabase
    .schema("finance")
    .from(table)
    .update({ is_primary: false })
    .eq(key, entityId)
    .neq("id", contactId);
  if (cleared.error) return { ok: false, error: "financeParty.master.saveFailed" };
  const { error } = await supabase.schema("finance").from(table).update({ is_primary: true }).eq("id", contactId).eq(key, entityId);
  if (error) return { ok: false, error: "financeParty.master.saveFailed" };
  revalidateParty(entityType);
  return { ok: true };
}

export async function deletePartyContact(
  entityType: PartyEntityType,
  entityId: string,
  contactId: string,
): Promise<{ ok: true } | Fail> {
  const ctx = await context(entityType, entityId, true);
  if ("error" in ctx) return { ok: false, error: ctx.error as string };
  const table = entityType === "vendor" ? "vendor_contacts" : "customer_contacts";
  const key = entityType === "vendor" ? "vendor_id" : "customer_id";
  const { error } = await ctx.supabase.schema("finance").from(table).delete().eq("id", contactId).eq(key, entityId);
  if (error) return { ok: false, error: "financeParty.master.deleteFailed" };
  revalidateParty(entityType);
  return { ok: true };
}
