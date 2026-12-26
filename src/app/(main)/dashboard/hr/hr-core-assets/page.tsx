import { redirect } from "next/navigation";
import { lagerAssetsHubHref } from "@/lib/nav/module-hub-tabs";

export default function HrCoreAssetsRedirectPage() {
  redirect(lagerAssetsHubHref());
}
