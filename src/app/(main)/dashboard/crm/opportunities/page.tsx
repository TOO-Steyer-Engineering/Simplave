import { redirect } from "next/navigation";
import { vertriebCanonicalHref } from "@/lib/nav/module-hub-tabs";

/** Legacy list path → Vertrieb hub L3 tab. Detail routes under /opportunities/[id] stay. */
export default function CrmOpportunitiesLegacyRedirect() {
  redirect(vertriebCanonicalHref("opportunities"));
}
