import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { createPaymentConfirmation } from "./actions";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CurrencyFormField } from "@/components/system/CurrencyCombobox";

export default async function NewPaymentConfirmationPage({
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
      <ShellPageTitle title={t("financePaymentConfirmation.newPaymentConfirmation")} />
              

      {params.error && (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4">
          <p className="text-sm text-[var(--status-bad-fg)]">{t(`financePaymentConfirmation.errors.${params.error}`)}</p>
        </div>
      )}

      <form action={createPaymentConfirmation} className="ui-section space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="payment-confirmations-confirmation-number" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financePaymentConfirmation.confirmationNumber")} ({t("common.optional")})
            </label>
            <Input id="payment-confirmations-confirmation-number"
              name="confirmation_number" className="w-full text-sm"
              placeholder={t("financePaymentConfirmation.numberAutoHint")}
             />
          </div>
          <div>
            <label htmlFor="payment-confirmations-payer-name" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financePaymentConfirmation.payerName")} *</label>
            <Input id="payment-confirmations-payer-name" name="payer_name" required className="w-full text-sm"  />
          </div>
          <div>
            <label htmlFor="payment-confirmations-amount" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financePaymentConfirmation.amount")} *</label>
            <Input id="payment-confirmations-amount" name="amount" type="number" step="0.01" min="0" required className="w-full text-sm"  />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financePaymentConfirmation.currency")}</label>
            <CurrencyFormField name="currency_code" className="h-9 w-full" />
          </div>
          <div>
            <label htmlFor="payment-confirmations-payment-method" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financePaymentConfirmation.paymentMethodLabel")}</label>
            <NativeSelect id="payment-confirmations-payment-method" name="payment_method" defaultValue="bank_transfer" className="w-full">
              <option value="bank_transfer">{t("financePaymentConfirmation.paymentMethod.bankTransfer")}</option>
              <option value="cash">{t("financePaymentConfirmation.paymentMethod.cash")}</option>
              <option value="card">{t("financePaymentConfirmation.paymentMethod.card")}</option>
              <option value="other">{t("financePaymentConfirmation.paymentMethod.other")}</option>
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="payment-confirmations-payment-date" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financePaymentConfirmation.paymentDate")}</label>
            <DatePicker id="payment-confirmations-payment-date" name="payment_date" defaultValue={new Date().toISOString().split("T")[0]} className="w-full" />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="payment-confirmations-reference-text" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financePaymentConfirmation.referenceText")}</label>
            <Input id="payment-confirmations-reference-text" name="reference_text" className="w-full text-sm" placeholder={t("financePaymentConfirmation.referenceTextPlaceholder")}  />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="payment-confirmations-notes-internal" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{t("financePaymentConfirmation.notesInternal")}</label>
            <Textarea id="payment-confirmations-notes-internal" name="notes_internal" rows={3} className="w-full text-sm" />
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">{t("financePaymentConfirmation.createAction")}</Button>
        </div>
      </form>
    </div>
  );
}
