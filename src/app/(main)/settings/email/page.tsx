import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

/** Legacy-URL — kanonische Settings-E-Mail mit MailSettingsClient */
export default function EmailSettingsLegacyRedirectPage() {
  redirect(Routes.settings.integrations.email);
}
