import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pickParam(
  params: Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  const raw = params[key];
  if (typeof raw === "string" && raw.trim()) return raw.trim();
  if (Array.isArray(raw) && raw[0]) return String(raw[0]).trim();
  return undefined;
}

export default async function FinanceCoreCustomersRedirectPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const q = pickParam(params, "q");
  const status = pickParam(params, "status");
  const next = new URLSearchParams();
  if (q) next.set("q", q);
  if (status) next.set("status", status);
  const suffix = next.toString();
  redirect(suffix ? `${Routes.finance.customers}?${suffix}` : Routes.finance.customers);
}
