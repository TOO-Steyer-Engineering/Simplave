import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { createDunningNotice } from "./actions";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { loadCoreInvoicePayments } from "@/lib/finance/core-invoice-payments.server";
import { formatCurrencyRegional, formatDateRegional, loadEffectiveRegionalSettings } from "@/lib/regional";

type InvoiceOption = {
  id: string;
  tenant_id: string;
  invoice_number: string;
  status: string;
  subject: string | null;
  invoice_date: string | null;
  due_date: string | null;
  customer_id: string | null;
  total_gross_minor: number;
  currency_code: string;
  reminder_sent_at: string | null;
  customers: { name: string } | null;
};

const INVOICE_COLUMNS =
  "id, tenant_id, invoice_number, status, subject, invoice_date, due_date, customer_id, total_gross_minor, currency_code, reminder_sent_at, customers(name)";

function addDaysIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default async function NewDunningPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    context?: string;
    prefill_finance_invoice_id?: string;
    invoice_id?: string;
    /** 0 = Zahlungserinnerung, 1–3 = Mahnstufe; ohne Angabe: nächste Stufe nach den bisherigen. */
    level?: string;
  }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const { t } = await getServerTranslator();
  const params = await searchParams;
  const handoverContext =
    params.context === "receivables" || params.context === "open_items" ? params.context : undefined;

  const prefillRaw = params.prefill_finance_invoice_id?.trim() || params.invoice_id?.trim();
  const prefillFinanceInvoiceId =
    prefillRaw &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(prefillRaw)
      ? prefillRaw
      : undefined;

  const { data: invoiceRows } = await supabase
    .schema("finance")
    .from("invoices")
    .select(INVOICE_COLUMNS)
    .neq("status", "draft")
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(200);
  const invoices = (invoiceRows ?? []) as unknown as InvoiceOption[];

  // Aus der Rechnung heraus: die Rechnung auch dann laden, wenn sie nicht unter den letzten 200 ist.
  let prefillInvoice = prefillFinanceInvoiceId ? invoices.find((inv) => inv.id === prefillFinanceInvoiceId) : undefined;
  if (prefillFinanceInvoiceId && !prefillInvoice) {
    const { data } = await supabase
      .schema("finance")
      .from("invoices")
      .select(INVOICE_COLUMNS)
      .eq("id", prefillFinanceInvoiceId)
      .maybeSingle();
    if (data) {
      prefillInvoice = data as unknown as InvoiceOption;
      invoices.unshift(prefillInvoice);
    }
  }

  // Offener Betrag (abzüglich Zahlungen) und nächste Stufe nach den bisherigen Mahnbelegen.
  let prefillOutstanding = "";
  let suggestedLevel = 1;
  if (prefillInvoice) {
    const payments = await loadCoreInvoicePayments(supabase, prefillInvoice);
    prefillOutstanding = (payments.openMinor / 100).toFixed(2);
    const { data: previous } = await supabase
      .schema("finance")
      .from("dunning_notices")
      .select("dunning_level")
      .eq("invoice_id", prefillInvoice.id)
      .neq("status", "void");
    const levels = (previous ?? []).map((row) => Number(row.dunning_level));
    // Eine per Mail verschickte Zahlungserinnerung zählt wie ein Beleg der Stufe 0.
    if (prefillInvoice.reminder_sent_at) levels.push(0);
    suggestedLevel = levels.length === 0 ? 0 : Math.min(3, Math.max(...levels) + 1);
  }
  const requestedLevel = Number.parseInt(params.level ?? "", 10);
  const defaultLevel = requestedLevel >= 0 && requestedLevel <= 3 ? requestedLevel : suggestedLevel;

  const regional = await loadEffectiveRegionalSettings(supabase, prefillInvoice?.tenant_id);
  const today = new Date().toISOString().split("T")[0];
  // Neue Frist: 7 Tage für die Zahlungserinnerung, 10 Tage für eine Mahnung.
  const defaultDueDate = addDaysIso(defaultLevel === 0 ? 7 : 10);
  const pageTitle = defaultLevel === 0 && prefillInvoice ? t("financeDunning.newReminder") : t("financeDunning.newDunning");
  const invoiceLabel = (inv: InvoiceOption) =>
    [inv.invoice_number, inv.customers?.name, inv.subject].filter(Boolean).join(" · ");

  return (
    <div className="space-y-4">
      <ShellPageTitle title={pageTitle} description={t("financeDunning.subtitle")} />

      {params.error && (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4">
          <p className="text-sm text-[var(--status-bad-fg)]">{t(`financeDunning.errors.${params.error}`)}</p>
        </div>
      )}

      {prefillFinanceInvoiceId && !handoverContext ? (
        <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]/90 p-4">
          <p className="text-sm text-[var(--status-ok-fg)]">{t("financeDunning.prefillFromBridgeNote")}</p>
        </div>
      ) : null}

      {handoverContext && (
        <div className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-4">
          <p className="text-sm text-[var(--status-warn-fg)]">
            {handoverContext === "receivables"
              ? t("financeDunning.handoverContextFromReceivables")
              : t("financeDunning.handoverContextFromOpenItems")}
          </p>
          <p className="mt-2 text-xs text-[var(--status-warn-fg)]/95">{t("financeDunning.newPageContextFootnote")}</p>
          {prefillFinanceInvoiceId ? (
            <p className="mt-2 text-xs font-medium text-[var(--status-warn-fg)]">
              {t("financeDunning.prefillFromBridgeNote")}
            </p>
          ) : null}
        </div>
      )}

      {prefillInvoice ? (
        <dl
          className="ui-section m-0 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3 lg:grid-cols-6"
          data-dunning-invoice-summary
        >
          {[
            [t("financeInvoices.invoiceNumber"), prefillInvoice.invoice_number],
            [t("nav.customers"), prefillInvoice.customers?.name ?? "—"],
            [t("financeInvoices.invoiceDate"), prefillInvoice.invoice_date ? formatDateRegional(regional, prefillInvoice.invoice_date) : "—"],
            [t("finance.dueDate"), prefillInvoice.due_date ? formatDateRegional(regional, prefillInvoice.due_date) : "—"],
            [t("financeDunning.invoiceGross"), formatCurrencyRegional(regional, prefillInvoice.total_gross_minor, prefillInvoice.currency_code)],
            [t("financeDunning.outstandingAmount"), formatCurrencyRegional(regional, Math.round(Number(prefillOutstanding || 0) * 100), prefillInvoice.currency_code)],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-[var(--shell-text-muted)]">{label}</dt>
              <dd className="m-0 truncate font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <form action={createDunningNotice} className="ui-section space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="dunning-invoice-id" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeInvoices.invoiceNumber")} *
            </label>
            <NativeSelect id="dunning-invoice-id"
              name="invoice_id"
              required
              className="w-full"
              defaultValue={prefillInvoice?.id ?? ""}
            >
              <option value="" disabled>
                {t("common.selectPlaceholder")}
              </option>
              {invoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {invoiceLabel(inv)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="dunning-dunning-number" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeDunning.dunningNumber")} ({t("common.optional")})
            </label>
            <Input id="dunning-dunning-number"
              name="dunning_number" className="w-full text-sm"
              placeholder={t("financeDunning.numberAutoHint")}
             />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="dunning-dunning-level" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeDunning.level")}
            </label>
            <NativeSelect id="dunning-dunning-level"
              name="dunning_level"
              defaultValue={String(defaultLevel)}
              className="w-full"
            >
              <option value="0">{t("financeDunning.levelReminder")}</option>
              <option value="1">{t("financeDunning.levelValue", { level: 1 })}</option>
              <option value="2">{t("financeDunning.levelValue", { level: 2 })}</option>
              <option value="3">{t("financeDunning.levelValue", { level: 3 })}</option>
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="dunning-due-date" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeDunning.dueDate")}
            </label>
            <DatePicker id="dunning-due-date" name="due_date" defaultValue={defaultDueDate} className="w-full" />
          </div>
          <div>
            <label htmlFor="dunning-issue-date" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeDunning.issueDate")}
            </label>
            <DatePicker id="dunning-issue-date" name="issue_date" defaultValue={today} className="w-full" />
          </div>
          <div>
            <label htmlFor="dunning-outstanding-amount" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeDunning.outstandingAmount")} ({t("common.optional")})
            </label>
            <Input id="dunning-outstanding-amount"
              name="outstanding_amount"
              type="number"
              step="0.01"
              min="0" className="w-full text-sm"
              placeholder={t("financeDunning.outstandingHint")}
              defaultValue={prefillOutstanding}
             />
            <p className="mt-1 text-xs text-muted-foreground">{t("financeDunning.outstandingHint")}</p>
          </div>
          <div>
            <label htmlFor="dunning-fee-amount" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeDunning.feeAmount")} ({t("common.optional")})
            </label>
            <Input id="dunning-fee-amount"
              name="fee_amount"
              type="number"
              step="0.01"
              min="0" className="w-full text-sm"
              placeholder={t("financeDunning.feeAmountHint")}
             />
            <p className="mt-1 text-xs text-muted-foreground">{t("financeDunning.feeAmountHint")}</p>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="dunning-notes-internal" className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">
              {t("financeOrders.internalNotes")}
            </label>
            <Textarea id="dunning-notes-internal"
              name="notes_internal"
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
