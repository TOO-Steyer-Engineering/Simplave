import { redirect } from "next/navigation";

/** Konsolidiert mit Sprache/Region unter /settings/app/locale (keine Coming-Soon-Insel). */
export default function SettingsCurrencyRedirectPage() {
  redirect("/settings/app/locale?section=regional-formats");
}
