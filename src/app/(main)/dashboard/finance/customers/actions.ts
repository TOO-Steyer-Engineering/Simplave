"use server";

import { createClient } from "@/lib/database/server";
import { revalidatePath } from "next/cache";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import type { PartyAddressInput } from "@/lib/finance/party-address";
import { upsertPartyAddresses } from "@/lib/finance/party-address.server";
import { resolvePartyNumber } from "@/lib/finance/party-number";
import { resolveContactNumber } from "@/lib/finance/contact-number";
import type { PartyCustomFieldEntry } from "@/lib/finance/party-custom-fields";
import { normalizePartyCustomFieldsForSave } from "@/lib/finance/party-custom-fields";
import {
  loadTenantTaxIdOverrides,
  upsertPartyCustomFieldValues,
} from "@/lib/finance/party-custom-field-values.server";
import { overridesForCountry } from "@/lib/finance/party-tax-id-profile";
import {
  buildPartyTaxWriteColumns,
  type PartyTaxIdValues,
} from "@/lib/finance/party-tax-ids";
import { getServerTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";
import { randomUUID } from "crypto";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

export type CustomerWriteInput = {
  name: string;
  legal_name?: string | null;
  customer_number?: string | null;
  vat_id?: string | null;
  tax_number?: string | null;
  tax_domicile_country_code?: string | null;
  tax_id_1?: string | null;
  tax_id_2?: string | null;
  tax_id_3?: string | null;
  tax_id_4?: string | null;
  payment_terms?: string | null;
  default_currency_code?: string | null;
  default_language_code?: string | null;
  site_id?: string | null;
  status?: "active" | "inactive" | "blocked";
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  commercial_register_id?: string | null;
  legal_form?: string | null;
  notes?: string | null;
  tags?: string[];
  credit_limit_minor?: number | null;
  invoice_email?: string | null;
  customer_segment?: string | null;
  custom_fields?: PartyCustomFieldEntry[];
  customFieldValues?: Record<string, string>;
  addresses?: PartyAddressInput[];
  primaryContact?: {
    name: string;
    email?: string | null;
    phone?: string | null;
    role?: string | null;
  } | null;
};

function nullIfBlank(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed ? trimmed : null;
}

async function resolveCustomerTaxColumns(input: CustomerWriteInput) {
  const hasSlotInput =
    input.tax_domicile_country_code !== undefined ||
    input.tax_id_1 !== undefined ||
    input.tax_id_2 !== undefined ||
    input.tax_id_3 !== undefined ||
    input.tax_id_4 !== undefined;

  if (!hasSlotInput) {
    return {
      vat_id: nullIfBlank(input.vat_id),
      tax_number: nullIfBlank(input.tax_number),
    };
  }

  const values: PartyTaxIdValues = {
    tax_domicile_country_code: nullIfBlank(input.tax_domicile_country_code)?.toUpperCase() ?? null,
    tax_id_1: nullIfBlank(input.tax_id_1),
    tax_id_2: nullIfBlank(input.tax_id_2),
    tax_id_3: nullIfBlank(input.tax_id_3),
    tax_id_4: nullIfBlank(input.tax_id_4),
  };

  const supabase = await createClient();
  const allOverrides = await loadTenantTaxIdOverrides(supabase);
  const overrides = overridesForCountry(allOverrides, values.tax_domicile_country_code);
  const result = buildPartyTaxWriteColumns(values, overrides);
  if (!result.ok) {
    const { t } = await getServerTranslator();
    throw new Error(t(result.messageKey));
  }
  return result.columns;
}

function extendedCustomerColumns(input: CustomerWriteInput) {
  return {
    email: input.email?.trim() || null,
    phone: input.phone?.trim() || null,
    website: input.website?.trim() || null,
    commercial_register_id: input.commercial_register_id?.trim() || null,
    legal_form: input.legal_form?.trim() || null,
    notes: input.notes?.trim() || null,
    tags: input.tags ?? [],
    credit_limit_minor: input.credit_limit_minor ?? null,
    invoice_email: input.invoice_email?.trim() || null,
    customer_segment: input.customer_segment?.trim() || null,
    custom_fields:
      input.customFieldValues != null
        ? []
        : normalizePartyCustomFieldsForSave(input.custom_fields ?? []),
  };
}

export async function createCustomer(input: CustomerWriteInput) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  if (!tenantId) throw new Error("TENANT_NOT_SET");

  const name = input.name?.trim();
  if (!name) throw new Error("NAME_REQUIRED");

  const customerNumber = await resolvePartyNumber(supabase, {
    type: "customer",
    explicitFromUser: input.customer_number,
    idForFallback: randomUUID(),
  });

  const taxColumns = await resolveCustomerTaxColumns(input);

  const { data: customer, error } = await supabase
    .schema("finance")
    .from("customers")
    .insert({
      tenant_id: tenantId,
      name,
      legal_name: input.legal_name?.trim() || null,
      customer_number: customerNumber,
      payment_terms: input.payment_terms?.trim() || null,
      default_currency_code: input.default_currency_code?.trim() || null,
      default_language_code: input.default_language_code?.trim() || null,
      site_id: input.site_id?.trim() || null,
      status: input.status ?? "active",
      ...taxColumns,
      ...extendedCustomerColumns(input),
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  await upsertPartyAddresses(supabase, tenantId, "customer", customer.id, input.addresses ?? []);

  if (input.customFieldValues) {
    await upsertPartyCustomFieldValues(
      supabase,
      tenantId,
      "customers",
      "customer",
      customer.id,
      input.customFieldValues,
    );
  }

  const contact = input.primaryContact;
  const contactName = contact?.name?.trim();
  if (contactName) {
    const contactNumber = await resolveContactNumber(supabase, tenantId);
    const { error: contactError } = await supabase
      .schema("finance")
      .from("customer_contacts")
      .insert({
        tenant_id: tenantId,
        customer_id: customer.id,
        contact_number: contactNumber,
        name: contactName,
        email: contact?.email?.trim() || null,
        phone: contact?.phone?.trim() || null,
        role: contact?.role?.trim() || null,
        is_primary: true,
      });
    if (contactError) throw new Error(contactError.message);
  }

  revalidatePath(Routes.finance.customers);
  revalidatePath(Routes.finance.contacts);
  revalidatePath(Routes.finance.root);
  return { id: customer.id };
}

export async function updateCustomer(input: CustomerWriteInput & { id: string }) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const name = input.name?.trim();
  if (!name) throw new Error("NAME_REQUIRED");

  const taxColumns = await resolveCustomerTaxColumns(input);

  const { error } = await supabase
    .schema("finance")
    .from("customers")
    .update({
      name,
      legal_name: input.legal_name?.trim() || null,
      customer_number: input.customer_number?.trim() || null,
      payment_terms: input.payment_terms?.trim() || null,
      default_currency_code: input.default_currency_code?.trim() || null,
      default_language_code: input.default_language_code?.trim() || null,
      site_id: input.site_id?.trim() || null,
      status: input.status ?? "active",
      ...taxColumns,
      ...extendedCustomerColumns(input),
    })
    .eq("id", input.id);

  if (error) throw new Error(error.message);

  const tenantId = await getTenantId(supabase);
  if (tenantId) {
    await upsertPartyAddresses(supabase, tenantId, "customer", input.id, input.addresses ?? []);
    if (input.customFieldValues) {
      await upsertPartyCustomFieldValues(
        supabase,
        tenantId,
        "customers",
        "customer",
        input.id,
        input.customFieldValues,
      );
    }
  }

  revalidatePath(Routes.finance.customers);
  revalidatePath(Routes.finance.contacts);
  revalidatePath(Routes.finance.customer(input.id));
  revalidatePath(Routes.finance.root);
}
