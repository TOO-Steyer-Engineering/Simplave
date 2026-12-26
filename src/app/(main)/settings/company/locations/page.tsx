import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

export default async function SettingsCompanyLocationsPage() {
  redirect(Routes.company.locations);
}
