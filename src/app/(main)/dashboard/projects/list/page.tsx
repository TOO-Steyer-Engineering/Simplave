import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

export default function ProjectsListPage() {
  redirect(Routes.projects.root);
}
