import { redirect } from "next/navigation";
import { partnerCanonicalHref } from "@/lib/nav/module-hub-tabs";

/** Legacy CRM-Kundenakte → Partner → Kunden. */
export default function CrmCustomersLegacyRedirect() {
  redirect(partnerCanonicalHref("customers"));
}
