import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function FinanceCoreCustomersNewRedirectPage() {
  redirect(Routes.finance.customers);
}
