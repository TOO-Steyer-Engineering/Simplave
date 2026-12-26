import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { createOrder } from "./actions";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

export default async function NewOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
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

  const { data: offers } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, offer_number")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="space-y-4">
      <ShellPageTitle title={t("financeOrders.newOrder")} description={t("financeOrders.subtitle")} />

      {params.error && (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4">
          <p className="text-sm text-[var(--status-bad-fg)]">{t(`financeOrders.errors.${params.error}`)}</p>
        </div>
      )}

      <form action={createOrder} className="ui-section space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="orders-customer-id" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeProformaInvoice.customer")} *
            </label>
            <NativeSelect id="orders-customer-id"
              name="customer_id"
              required
              className="w-full"
              defaultValue=""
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
            <label htmlFor="orders-offer-id" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeOffers.offerNumber")} ({t("common.optional")})
            </label>
            <NativeSelect id="orders-offer-id"
              name="offer_id"
              className="w-full"
              defaultValue=""
            >
              <option value="">{t("common.none")}</option>
              {(offers ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.offer_number}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="orders-order-number" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeOrders.orderNumber")} ({t("common.optional")})
            </label>
            <Input id="orders-order-number"
              name="order_number" className="w-full text-sm"
              placeholder={t("financeOrders.numberAutoHint")}
             />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="orders-notes-internal" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeOrders.internalNotes")}
            </label>
            <Textarea id="orders-notes-internal"
              name="notes_internal"
              rows={3}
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
