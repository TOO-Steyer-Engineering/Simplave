import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

export const dynamic = "force-dynamic";

/** Post-Closure 03b: Alias-Detail → kanonischer Run unter finance-core-vendor-payment-runs. */
export default async function FinanceVendorPaymentRunAliasDetailPage({
  params,
}: {
  params: Promise<{ runId: string }>;
}) {
  const { runId } = await params;
  redirect(Routes.finance.vendorPaymentRun(runId));
}
