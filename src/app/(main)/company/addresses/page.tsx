import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

/**
 * DCL-02/DCL-06: Keine parallele Pflegeoberfläche – ausschließlich Redirect auf die verbindliche Hauptoberfläche.
 * CAL-03: führende Oberfläche = `/company/locations`.
 */
export default async function CompanyAddressesPage() {
  redirect(Routes.company.locations);
}
