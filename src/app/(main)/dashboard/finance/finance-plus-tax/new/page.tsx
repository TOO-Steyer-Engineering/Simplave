import { redirect } from "next/navigation";

import { Routes } from "@/lib/routes";

/** Steuerprofile sind Grundfunktion und liegen in den Einstellungen (Unternehmen → Steuern). */
export default function NewTaxProfilePage() {
  redirect(Routes.settings.modules.finance.taxes);
}
