import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { getAiRuntimeConfig } from "@/lib/ai/ai-config";
import { buildExpenseReceiptList } from "../_lib/build-finance-hub-document-list";
import FinanceExpenseReceiptsClient from "./FinanceExpenseReceiptsClient";

export default async function ExpenseReceiptListPage() {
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

  const categoryLabels: Record<string, string> = {
    travel: t("financeExpenseReceipt.category.travel"),
    material: t("financeExpenseReceipt.category.material"),
    office: t("financeExpenseReceipt.category.office"),
    software: t("financeExpenseReceipt.category.software"),
    other: t("financeExpenseReceipt.category.other"),
  };

  const { data } = await supabase
    .schema("finance")
    .from("expense_receipts")
    .select("id, expense_number, title, status, vendor_name, amount_minor, currency_code, expense_date, category")
    .order("created_at", { ascending: false });

  const { rows, viewById } = buildExpenseReceiptList(data ?? [], fmt, categoryLabels);

  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const aiConfig = await getAiRuntimeConfig();

  return (
    <FinanceExpenseReceiptsClient
      rows={rows}
      viewById={viewById}
      canWrite={canWrite}
      aiEnabled={aiConfig.enabled}
    />
  );
}
