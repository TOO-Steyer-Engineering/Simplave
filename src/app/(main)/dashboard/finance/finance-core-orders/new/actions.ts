"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { resolveFinanceDocumentNumber } from "@/lib/sequences/finance-document-sequence";
import { copyOfferItemsToOrder } from "@/lib/finance/finance-document-items.server";
import { tenantDefaultCurrencyCode } from "@/lib/finance/tenant-currency";
import { randomUUID } from "crypto";

export async function createOrder(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const customerId = (formData.get("customer_id") as string)?.trim();
  const offerIdRaw = (formData.get("offer_id") as string)?.trim();
  const offerId = offerIdRaw && offerIdRaw.length > 0 ? offerIdRaw : null;
  const notesInternal = (formData.get("notes_internal") as string)?.trim() || null;
  const orderNumberRaw = (formData.get("order_number") as string)?.trim() || "";

  if (!customerId) {
    redirect("/dashboard/finance/finance-core-orders/new?error=customer_required");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();

  if (!profile?.tenant_id) {
    redirect("/dashboard?error=no_tenant");
  }

  const seed = randomUUID();
  const orderNumber = await resolveFinanceDocumentNumber(supabase, {
    sequenceType: "order",
    explicitFromUser: orderNumberRaw,
    idForFallback: seed,
    fallbackPrefix: "AUF",
    siteId: null,
  });

  let currencyCode = await tenantDefaultCurrencyCode(supabase, profile.tenant_id);
  if (offerId) {
    const { data: offer } = await supabase
      .schema("finance")
      .from("offers")
      .select("id, customer_id, currency_code, notes_internal")
      .eq("id", offerId)
      .maybeSingle();
    if (offer?.customer_id && offer.customer_id !== customerId) {
      redirect("/dashboard/finance/finance-core-orders/new?error=offer_customer_mismatch");
    }
    if (offer?.currency_code) currencyCode = offer.currency_code as string;
  }

  const { data: row, error } = await supabase
    .schema("finance")
    .from("orders")
    .insert({
      tenant_id: profile.tenant_id,
      order_number: orderNumber,
      customer_id: customerId,
      offer_id: offerId,
      notes_internal: notesInternal,
      status: "open",
      currency_code: currencyCode,
    })
    .select("id")
    .single();

  if (error || !row) {
    console.error("Order creation error:", error);
    redirect("/dashboard/finance/finance-core-orders/new?error=creation_failed");
  }

  if (offerId) {
    await copyOfferItemsToOrder(offerId, row.id as string);
  }

  revalidatePath("/dashboard/finance/finance-core-orders");
  redirect(`/dashboard/finance/finance-core-orders/${row.id}`);
}
