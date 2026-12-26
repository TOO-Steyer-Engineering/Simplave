import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

/** Dateiablage ist immer aktiv — der Modulschalter unter Einstellungen entfällt. */
export default function FilesModuleSettingsPage() {
  redirect(Routes.files.root);
}
