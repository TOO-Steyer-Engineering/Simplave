import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { createCreditNote } from "./actions";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

export default async function NewCreditNotePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; invoice_id?: string }>;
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

  const { data: invoices } = await supabase
    .schema("finance")
    .from("invoices")
    .select("id, invoice_number, customer_id, total_gross_minor, currency_code")
    .order("created_at", { ascending: false })
    .limit(100);

  const prefillInvoice = params.invoice_id
    ? (invoices ?? []).find((inv) => inv.id === params.invoice_id)
    : undefined;
  const prefillCustomerId = prefillInvoice?.customer_id ?? "";
  const prefillAmount =
    prefillInvoice?.total_gross_minor != null
      ? (Number(prefillInvoice.total_gross_minor) / 100).toFixed(2)
      : "";

  return (
    <div className="space-y-4">
      <ShellPageTitle title={t("financeCreditNotes.newCreditNote")} description={t("financeCreditNotes.subtitle")} />

      {params.error && (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4">
          <p className="text-sm text-[var(--status-bad-fg)]">{t(`financeCreditNotes.errors.${params.error}`)}</p>
        </div>
      )}

      <form action={createCreditNote} className="ui-section space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="credit-notes-customer-id" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeProformaInvoice.customer")} *
            </label>
            <NativeSelect id="credit-notes-customer-id"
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
            <label htmlFor="credit-notes-invoice-id" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeCreditNotes.originalInvoice")} ({t("common.optional")})
            </label>
            <NativeSelect id="credit-notes-invoice-id"
              name="invoice_id"
              className="w-full"
              defaultValue={prefillInvoice?.id ?? ""}
            >
              <option value="">{t("common.none")}</option>
              {(invoices ?? []).map((inv) => (
                <option key={inv.id} value={inv.id} data-customer={inv.customer_id}>
                  {inv.invoice_number}
                </option>
              ))}
            </NativeSelect>
            <p className="text-xs text-[var(--shell-text-muted)] mt-1">{t("financeCreditNotes.invoiceMustMatchCustomer")}</p>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="credit-notes-credit-note-number" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeCreditNotes.creditNoteNumber")} ({t("common.optional")})
            </label>
            <Input id="credit-notes-credit-note-number"
              name="credit_note_number" className="w-full text-sm"
              placeholder={t("financeCreditNotes.numberAutoHint")}
             />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="credit-notes-amount" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("finance.gross")}
            </label>
            <Input id="credit-notes-amount"
              name="amount"
              type="number"
              step="0.01"
              min="0"
              className="w-full text-sm"
              defaultValue={prefillAmount}
             />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="credit-notes-reason" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeCreditNotes.reason")}
            </label>
            <Textarea id="credit-notes-reason"
              name="reason"
              rows={8}
              className="min-h-32 w-full text-sm"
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
