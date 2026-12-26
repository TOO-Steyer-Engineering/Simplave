import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

/** Legacy-Alias — Budget vs. Ist lebt kanonisch in Finanzen, nicht in Projektberichte. */
export default function ProjectReportsBudgetVsIstPage() {
  redirect(Routes.finance.budgetVsActual);
}
