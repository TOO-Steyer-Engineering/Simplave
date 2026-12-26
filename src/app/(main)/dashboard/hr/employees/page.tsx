import { redirect } from "next/navigation";
import { personalLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function HrEmployeesLegacyRedirectPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  redirect(personalLegacySearchToHubHref("employees", params));
}
