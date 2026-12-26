import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

export default async function SettingsCompanyAddressesPage() {
  redirect(Routes.company.locations);
}
