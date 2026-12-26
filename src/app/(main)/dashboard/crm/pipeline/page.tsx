import { redirect } from "next/navigation";
import { vertriebCanonicalHref } from "@/lib/nav/module-hub-tabs";

/** Legacy list path → Vertrieb hub L3 tab. */
export default function CrmPipelineLegacyRedirect() {
  redirect(vertriebCanonicalHref("pipeline"));
}
