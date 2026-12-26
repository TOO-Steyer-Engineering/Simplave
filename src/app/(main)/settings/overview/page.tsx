import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

/** Launcher-URL bleibt `/settings/overview`; Inhalt liegt im Admin-Hub. */
export default function SettingsOverviewPage() {
  redirect(Routes.company.overview);
}
