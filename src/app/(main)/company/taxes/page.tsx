import { redirect } from "next/navigation";

import { Routes } from "@/lib/routes";

/** Steuerprofile je Land liegen unter Unternehmen → Steuern (Finanz-Einstellungen). */
export default function CompanyTaxesPage() {
  redirect(Routes.settings.modules.finance.taxes);
}
