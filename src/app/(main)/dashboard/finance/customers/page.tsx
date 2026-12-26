import { redirect } from "next/navigation";
import { partnerCanonicalHref } from "@/lib/nav/module-hub-tabs";

function withPreservedQuery(href: string, sp: Record<string, string | string[] | undefined>) {
  const params = new URLSearchParams();
  for (const [key, raw] of Object.entries(sp)) {
    if (key === "tab") continue;
    if (Array.isArray(raw)) {
      for (const v of raw) params.append(key, String(v));
    } else if (typeof raw === "string" && raw.length > 0) {
      params.set(key, raw);
    }
  }
  const q = params.toString();
  return q ? `${href}&${q}` : href;
}

/** Legacy list path → Partner hub L3 tab. Detail routes under /customers/[id] stay. */
export default async function FinanceCustomersLegacyRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  redirect(withPreservedQuery(partnerCanonicalHref("customers"), sp));
}
