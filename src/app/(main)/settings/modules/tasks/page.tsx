import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

export default function TasksModuleSettingsPage() {
  redirect(Routes.settings.accessTaskAssignment);
}
