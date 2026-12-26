import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { buildPaymentConfirmationList } from "../_lib/build-finance-hub-document-list";
import FinancePaymentConfirmationsClient from "./FinancePaymentConfirmationsClient";

export default async function PaymentConfirmationListPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { t } = await getServerTranslator();
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const regionalSettings = await loadEffectiveRegionalSettings(supabase, profile?.tenant_id);
  const fmt = regionalFormatters(regionalSettings);

  const paymentMethodLabels: Record<string, string> = {
    bank_transfer: t("financePaymentConfirmation.paymentMethod.bankTransfer"),
    cash: t("financePaymentConfirmation.paymentMethod.cash"),
    card: t("financePaymentConfirmation.paymentMethod.card"),
    other: t("financePaymentConfirmation.paymentMethod.other"),
  };

  const { data } = await supabase
    .schema("finance")
    .from("payment_confirmations")
    .select("id, confirmation_number, status, payer_name, amount_minor, currency_code, payment_method, payment_date")
    .order("created_at", { ascending: false });

  const { rows, viewById } = buildPaymentConfirmationList(data ?? [], fmt, paymentMethodLabels);

  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);

  return <FinancePaymentConfirmationsClient rows={rows} viewById={viewById} canWrite={canWrite} />;
}
