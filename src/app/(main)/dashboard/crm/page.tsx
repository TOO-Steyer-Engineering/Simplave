import { redirect } from "next/navigation";
import { crmHubRedirectHref } from "@/lib/nav/module-hub-tabs";

export default async function CrmModuleHubRedirect({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const sp = await searchParams;
  redirect(crmHubRedirectHref(sp.tab));
}
