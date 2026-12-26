import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

export default function HeuteAliasPage() {
  redirect(Routes.heute);
}
