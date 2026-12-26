import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

/** Früherer Hub ohne eigene Inhalte — Standardziel Finanz-Nummernkreise. */
export default function SequencesHubPage() {
  redirect(Routes.settings.modules.finance.sequences);
}
