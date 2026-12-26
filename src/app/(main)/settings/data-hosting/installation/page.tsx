import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

/** Limits-Seite entfernt: Sitzungs-Timeout liegt unter 2FA / Sicherheit. */
export default function DataHostingInstallationPage() {
  redirect(Routes.settings.app.security);
}
