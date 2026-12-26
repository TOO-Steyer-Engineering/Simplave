import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { createProformaInvoice } from "./actions";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CurrencyFormField } from "@/components/system/CurrencyCombobox";

export default async function NewProformaInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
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

  const today = new Date().toISOString().split("T")[0];

  return (
    <div className="space-y-4">
      <ShellPageTitle
        title={t("financeProformaInvoice.newProformaInvoice")}
        description={t("financeProformaInvoice.subtitle")}
      />

      {params.error ? (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4">
          <p className="text-sm text-[var(--status-bad-fg)]">
            {t(`financeProformaInvoice.errors.${params.error}`)}
          </p>
        </div>
      ) : null}

      <form action={createProformaInvoice} className="ui-section space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label htmlFor="proforma-invoices-customer-id" className="mb-1 block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("financeProformaInvoice.customer")} *
            </label>
            <NativeSelect id="proforma-invoices-customer-id"
              name="customer_id"
              required
              className="w-full"
            >
              <option value="">{t("common.none")}</option>
              {(customers ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="proforma-invoices-proforma-number" className="mb-1 block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("financeProformaInvoice.proformaNumber")} ({t("common.optional")})
            </label>
            <Input id="proforma-invoices-proforma-number"
              name="proforma_number" className="w-full text-sm"
              placeholder={t("financeProformaInvoice.numberAutoHint")}
             />
          </div>
          <div>
            <label htmlFor="proforma-invoices-amount" className="mb-1 block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("financeProformaInvoice.amount")} *
            </label>
            <Input id="proforma-invoices-amount"
              name="amount"
              type="number"
              step="0.01"
              min="0"
              required className="w-full text-sm"
             />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("finance.currency")}
            </label>
            <CurrencyFormField name="currency_code" className="h-9 w-full" />
          </div>
          <div>
            <label htmlFor="proforma-invoices-issue-date" className="mb-1 block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("financeProformaInvoice.issueDate")}
            </label>
            <DatePicker id="proforma-invoices-issue-date" name="issue_date" defaultValue={today} className="w-full" />
          </div>
          <div>
            <label htmlFor="proforma-invoices-valid-until" className="mb-1 block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("financeProformaInvoice.validUntil")}
            </label>
            <DatePicker id="proforma-invoices-valid-until" className="w-full" name="valid_until" />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="proforma-invoices-notes-internal" className="mb-1 block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("financeOrders.internalNotes")}
            </label>
            <Textarea id="proforma-invoices-notes-internal"
              name="notes_internal"
              rows={2}
              className="w-full text-sm"
            />
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
            {t("financeProformaInvoice.createAction")}
          </Button>
        </div>
      </form>
    </div>
  );
}
