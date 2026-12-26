import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

export const dynamic = "force-dynamic";

/** Post-Closure 03b: Alias-Hub → kanonische Vendor-Payment-Runs-Liste. */
export default function FinanceVendorPaymentRunsAliasHubPage() {
  redirect(Routes.finance.vendorPaymentRuns);
}
