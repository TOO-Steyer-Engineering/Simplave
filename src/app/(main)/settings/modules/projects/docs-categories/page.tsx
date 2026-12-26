import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

/** Ordner-Vorlage liegt bei Dokumente, nicht unter Projekte. */
export default function ProjectsDocsCategoriesPage() {
  redirect(Routes.settings.modules.documents);
}
