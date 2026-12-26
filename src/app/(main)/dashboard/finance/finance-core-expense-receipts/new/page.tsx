import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { createExpenseReceipt } from "./actions";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CurrencyFormField } from "@/components/system/CurrencyCombobox";

export default async function NewExpenseReceiptPage({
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

  const categoryLabels: Record<string, string> = {
    travel: t("financeExpenseReceipt.category.travel"),
    material: t("financeExpenseReceipt.category.material"),
    office: t("financeExpenseReceipt.category.office"),
    software: t("financeExpenseReceipt.category.software"),
    other: t("financeExpenseReceipt.category.other"),
  };

  return (
    <div className="space-y-4">
      <ShellPageTitle title={t("financeExpenseReceipt.newExpenseReceipt")} />
              

      {params.error && (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4">
          <p className="text-sm text-[var(--status-bad-fg)]">{t(`financeExpenseReceipt.errors.${params.error}`)}</p>
        </div>
      )}

      <form action={createExpenseReceipt} className="ui-section space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="expense-receipts-expense-number" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeExpenseReceipt.expenseNumber")} ({t("common.optional")})
            </label>
            <Input id="expense-receipts-expense-number"
              name="expense_number" className="w-full text-sm"
              placeholder={t("financeExpenseReceipt.numberAutoHint")}
             />
          </div>
          <div>
            <label htmlFor="expense-receipts-title" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financeExpenseReceipt.titleLabel")} *</label>
            <Input id="expense-receipts-title" name="title" required className="w-full text-sm"  />
          </div>
          <div>
            <label htmlFor="expense-receipts-amount" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financeExpenseReceipt.amount")} *</label>
            <Input id="expense-receipts-amount" name="amount" type="number" step="0.01" min="0" required className="w-full text-sm"  />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financeExpenseReceipt.currency")}</label>
            <CurrencyFormField name="currency_code" className="h-9 w-full" />
          </div>
          <div>
            <label htmlFor="expense-receipts-category" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financeExpenseReceipt.categoryLabel")} *</label>
            <NativeSelect id="expense-receipts-category" name="category" defaultValue="other" className="w-full">
              {Object.entries(categoryLabels).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="expense-receipts-expense-date" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financeExpenseReceipt.expenseDate")}</label>
            <DatePicker id="expense-receipts-expense-date" name="expense_date" defaultValue={new Date().toISOString().split("T")[0]} className="w-full" />
          </div>
          <div>
            <label htmlFor="expense-receipts-vendor-name" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financeExpenseReceipt.vendorName")}</label>
            <Input id="expense-receipts-vendor-name" name="vendor_name" className="w-full text-sm"  />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="expense-receipts-notes-internal" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financeExpenseReceipt.notesInternal")}</label>
            <Textarea id="expense-receipts-notes-internal" name="notes_internal" rows={3} className="w-full text-sm" />
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">{t("financeExpenseReceipt.createAction")}</Button>
        </div>
      </form>
    </div>
  );
}
