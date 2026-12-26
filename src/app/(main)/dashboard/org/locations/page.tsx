import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

/** CAL-03: Dashboard-Org → dieselbe konsolidierte Oberfläche wie /company/locations */
export default function OrgLocationsPage() {
  redirect(Routes.company.locations);
}
