import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";
import { resolveFepr3ActionErrorMessage } from "@/lib/finance/employee-payment-run-fepr3-ui";
import { createEmployeePaymentRunAction } from "../actions";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CurrencyFormField } from "@/components/system/CurrencyCombobox";

export default async function EmployeePaymentRunsNewPage({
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

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const leRes = await supabase
    .from("hr_core_legal_entities")
    .select("id, name")
    .eq("tenant_id", tenantId)
    .order("name", { ascending: true });

  const legalEntities = (leRes.data ?? []) as { id: string; name: string | null }[];

  const { t } = await getServerTranslator();
  const sp = await searchParams;
  const errMsg = resolveFepr3ActionErrorMessage(t, sp.error);

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="max-w-lg space-y-6">
      <header>
        <p className="mt-2 text-sm text-[var(--shell-text-secondary)]">{t("finance.fepr3.createIntro")}</p>
      </header>

      {errMsg ? (
        <p className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-3 py-2 text-sm text-[var(--status-bad-fg)]">
          {errMsg}
        </p>
      ) : null}

      {legalEntities.length === 0 ? (
        <p className="text-sm text-[var(--status-warn-fg)]">{t("finance.fepr3.noLegalEntities")}</p>
      ) : (
        <form action={createEmployeePaymentRunAction} className="space-y-4 ui-section p-4">
          <div>
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)]" htmlFor="run_number">
              {t("finance.fepr3.fieldRunNumber")}
            </label>
            <Input
              id="run_number"
              name="run_number"
              required className="mt-1 w-full"
             />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)]" htmlFor="legal_entity_id">
              {t("finance.fepr3.fieldLegalEntity")}
            </label>
            <NativeSelect
              id="legal_entity_id"
              name="legal_entity_id"
              required
              className="mt-1 w-full"
            >
              <option value="">{t("finance.fepr3.selectLegalEntity")}</option>
              {legalEntities.map((le) => (
                <option key={le.id} value={le.id}>
                  {le.name ?? le.id}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[var(--shell-text-secondary)]" htmlFor="covered_period_start">
                {t("finance.fepr3.fieldPeriodStart")}
              </label>
              <DatePicker className="mt-1 w-full" name="covered_period_start" id="covered_period_start" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--shell-text-secondary)]" htmlFor="covered_period_end">
                {t("finance.fepr3.fieldPeriodEnd")}
              </label>
              <DatePicker className="mt-1 w-full" name="covered_period_end" id="covered_period_end" required />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[var(--shell-text-secondary)]" htmlFor="currency_code">
                {t("finance.fepr3.fieldCurrency")}
              </label>
              <CurrencyFormField
                id="currency_code"
                name="currency_code"
                className="mt-1 w-full"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--shell-text-secondary)]" htmlFor="payment_date">
                {t("finance.fepr3.fieldPaymentDateOptional")}
              </label>
              <DatePicker className="mt-1 w-full" name="payment_date" id="payment_date" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)]" htmlFor="notes">
              {t("finance.fepr3.fieldNotesOptional")}
            </label>
            <Textarea
              id="notes"
              name="notes"
              rows={3}
              className="mt-1 w-full text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
              {t("finance.fepr3.submitCreate")}
            </Button>
            <Link
              href={Routes.finance.employeePaymentRuns}
              className="inline-flex rounded-[5px] border border-input px-3 py-1.5 text-sm text-[var(--shell-text-primary)] hover:bg-[var(--shell-nav-hover-bg)]"
            >
              {t("common.cancel")}
            </Link>
          </div>
        </form>
      )}
      </div>
    </div>
  );
}
