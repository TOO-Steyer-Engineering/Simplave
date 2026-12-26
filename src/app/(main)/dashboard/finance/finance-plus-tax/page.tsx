import { redirect } from "next/navigation";

import { Routes } from "@/lib/routes";

/** Steuerprofile sind Grundfunktion und liegen in den Einstellungen (Unternehmen → Steuern). */
export default function TaxPage() {
  redirect(Routes.settings.modules.finance.taxes);
}
