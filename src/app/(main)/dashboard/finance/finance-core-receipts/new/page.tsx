import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { createReceipt } from "./actions";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CurrencyFormField } from "@/components/system/CurrencyCombobox";

export default async function NewReceiptPage({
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

  return (
    <div className="space-y-4">
      <ShellPageTitle title={t("financeReceipt.newReceipt")} />
              

      {params.error && (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4">
          <p className="text-sm text-[var(--status-bad-fg)]">{t(`financeReceipt.errors.${params.error}`)}</p>
        </div>
      )}

      <form action={createReceipt} className="ui-section space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="receipts-receipt-number" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeReceipt.receiptNumber")} ({t("common.optional")})
            </label>
            <Input id="receipts-receipt-number"
              name="receipt_number" className="w-full text-sm"
              placeholder={t("financeReceipt.numberAutoHint")}
             />
          </div>
          <div>
            <label htmlFor="receipts-payer-name" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeReceipt.payer")} *
            </label>
            <Input id="receipts-payer-name"
              name="payer_name"
              required className="w-full text-sm"
             />
          </div>
          <div>
            <label htmlFor="receipts-amount" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeReceipt.amount")} *
            </label>
            <Input id="receipts-amount"
              name="amount"
              type="number"
              step="0.01"
              min="0"
              required className="w-full text-sm"
             />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeReceipt.currency")}
            </label>
            <CurrencyFormField name="currency_code" className="h-9 w-full" />
          </div>
          <div>
            <label htmlFor="receipts-payment-method" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeReceipt.paymentMethodLabel")}
            </label>
            <NativeSelect id="receipts-payment-method"
              name="payment_method"
              defaultValue="bank_transfer"
              className="w-full"
            >
              <option value="bank_transfer">{t("financeReceipt.paymentMethod.bankTransfer")}</option>
              <option value="cash">{t("financeReceipt.paymentMethod.cash")}</option>
              <option value="card">{t("financeReceipt.paymentMethod.card")}</option>
              <option value="other">{t("financeReceipt.paymentMethod.other")}</option>
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="receipts-issue-date" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeReceipt.issueDate")}
            </label>
            <DatePicker id="receipts-issue-date" name="issue_date" defaultValue={new Date().toISOString().split("T")[0]} className="w-full" />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="receipts-reference-text" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeReceipt.referenceText")}
            </label>
            <Input id="receipts-reference-text"
              name="reference_text" className="w-full text-sm"
              placeholder={t("financeReceipt.referenceTextPlaceholder")}
             />
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
            {t("financeReceipt.createAction")}
          </Button>
        </div>
      </form>
    </div>
  );
}
