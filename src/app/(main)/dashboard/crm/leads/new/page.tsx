import { redirect } from "next/navigation";
import { vertriebCanonicalHref } from "@/lib/nav/module-hub-tabs";

/** Lead-Erstellung läuft über LeadCreateDialog auf der Leads-Liste (wie Projekt-Create-Modal). */
export default function NewLeadPage() {
  redirect(vertriebCanonicalHref("leads"));
}
