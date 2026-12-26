import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { createDeliveryNote } from "./actions";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

export default async function NewDeliveryNotePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; order_id?: string; customer_id?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const { t } = await getServerTranslator();
  const params = await searchParams;

  const { data: customers } = await supabase
    .schema("finance")
    .from("customers")
    .select("id, name")
    .eq("status", "active")
    .order("name");

  const { data: orders } = await supabase
    .schema("finance")
    .from("orders")
    .select("id, order_number, customer_id")
    .order("created_at", { ascending: false })
    .limit(100);

  const prefillOrder = params.order_id
    ? (orders ?? []).find((o) => o.id === params.order_id)
    : undefined;
  // Bei gesetztem Auftrag gewinnt dessen FK-Kunde (finance.orders.customer_id) — nicht der
  // ggf. aus einem anderen ID-Raum stammende customer_id-Query-Parameter (Defense-in-depth).
  const prefillCustomerId = prefillOrder?.customer_id ?? params.customer_id ?? "";

  const today = new Date().toISOString().split("T")[0];

  return (
    <div className="space-y-4">
      <ShellPageTitle title={t("financeDeliveryNotes.newDeliveryNote")} />

      {params.error && (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4">
          <p className="text-sm text-[var(--status-bad-fg)]">{t(`financeDeliveryNotes.errors.${params.error}`)}</p>
        </div>
      )}

      <form action={createDeliveryNote} className="ui-section space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="delivery-notes-customer-id" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeProformaInvoice.customer")} *
            </label>
            <NativeSelect id="delivery-notes-customer-id"
              name="customer_id"
              required
              className="w-full"
              defaultValue={prefillCustomerId}
            >
              <option value="" disabled>
                {t("common.selectPlaceholder")}
              </option>
              {(customers ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="delivery-notes-order-id" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeOrders.orderNumber")} ({t("common.optional")})
            </label>
            <NativeSelect id="delivery-notes-order-id"
              name="order_id"
              className="w-full"
              defaultValue={prefillOrder?.id ?? ""}
            >
              <option value="">{t("common.none")}</option>
              {(orders ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.order_number}
                </option>
              ))}
            </NativeSelect>
            <p className="text-xs text-[var(--shell-text-muted)] mt-1">{t("financeDeliveryNotes.orderMustMatchCustomer")}</p>
          </div>
          <div>
            <label htmlFor="delivery-notes-delivery-note-number" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeDeliveryNotes.deliveryNoteNumber")} ({t("common.optional")})
            </label>
            <Input id="delivery-notes-delivery-note-number"
              name="delivery_note_number" className="w-full text-sm"
              placeholder={t("financeDeliveryNotes.numberAutoHint")}
             />
          </div>
          <div>
            <label htmlFor="delivery-notes-delivery-date" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeDeliveryNotes.deliveryDate")}
            </label>
            <DatePicker id="delivery-notes-delivery-date" name="delivery_date" defaultValue={today} className="w-full" />
          </div>
          <div>
            <label htmlFor="delivery-notes-issue-date" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeDeliveryNotes.issueDate")}
            </label>
            <DatePicker id="delivery-notes-issue-date" name="issue_date" defaultValue={today} className="w-full" />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="delivery-notes-shipping-address" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeDeliveryNotes.shippingAddress")}
            </label>
            <Textarea id="delivery-notes-shipping-address"
              name="shipping_address"
              rows={2}
              className="w-full text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="delivery-notes-notes-internal" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeOrders.internalNotes")}
            </label>
            <Textarea id="delivery-notes-notes-internal"
              name="notes_internal"
              rows={2}
              className="w-full text-sm"
            />
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
            {t("common.create")}
          </Button>
        </div>
      </form>
    </div>
  );
}
