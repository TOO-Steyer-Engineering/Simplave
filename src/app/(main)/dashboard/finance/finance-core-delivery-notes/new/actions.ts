"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { resolveFinanceDocumentNumber } from "@/lib/sequences/finance-document-sequence";
import { randomUUID } from "crypto";

export async function createDeliveryNote(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const customerId = (formData.get("customer_id") as string)?.trim();
  const orderIdRaw = (formData.get("order_id") as string)?.trim();
  const orderId = orderIdRaw && orderIdRaw.length > 0 ? orderIdRaw : null;
  const deliveryDate = (formData.get("delivery_date") as string)?.trim() || new Date().toISOString().split("T")[0];
  const issueDate = (formData.get("issue_date") as string)?.trim() || new Date().toISOString().split("T")[0];
  const shippingAddress = (formData.get("shipping_address") as string)?.trim() || null;
  const notesInternal = (formData.get("notes_internal") as string)?.trim() || null;
  const deliveryNoteNumberRaw = (formData.get("delivery_note_number") as string)?.trim() || "";

  if (!customerId) {
    redirect("/dashboard/finance/finance-core-delivery-notes/new?error=customer_required");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();

  if (!profile?.tenant_id) {
    redirect("/dashboard?error=no_tenant");
  }

  if (orderId) {
    const { data: ord } = await supabase
      .schema("finance")
      .from("orders")
      .select("id, tenant_id, customer_id")
      .eq("id", orderId)
      .single();
    if (!ord || ord.tenant_id !== profile.tenant_id || ord.customer_id !== customerId) {
      redirect("/dashboard/finance/finance-core-delivery-notes/new?error=order_mismatch");
    }
  }

  const seed = randomUUID();
  const deliveryNoteNumber = await resolveFinanceDocumentNumber(supabase, {
    sequenceType: "delivery_note",
    explicitFromUser: deliveryNoteNumberRaw,
    idForFallback: seed,
    fallbackPrefix: "LS",
    siteId: null,
  });

  const { data: row, error } = await supabase
    .schema("finance")
    .from("delivery_notes")
    .insert({
      tenant_id: profile.tenant_id,
      delivery_note_number: deliveryNoteNumber,
      status: "draft",
      order_id: orderId,
      customer_id: customerId,
      delivery_date: deliveryDate,
      issue_date: issueDate,
      shipping_address: shippingAddress,
      notes_internal: notesInternal,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !row) {
    console.error("Delivery note creation error:", error);
    redirect("/dashboard/finance/finance-core-delivery-notes/new?error=creation_failed");
  }

  revalidatePath("/dashboard/finance/finance-core-delivery-notes");
  redirect(`/dashboard/finance/finance-core-delivery-notes/${row.id}`);
}
