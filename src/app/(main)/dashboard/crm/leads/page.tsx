import { redirect } from "next/navigation";
import { vertriebCanonicalHref } from "@/lib/nav/module-hub-tabs";

/** Legacy list path → Vertrieb hub L3 tab. Detail routes under /leads/[id] stay. */
export default function CrmLeadsLegacyRedirect() {
  redirect(vertriebCanonicalHref("leads"));
}
