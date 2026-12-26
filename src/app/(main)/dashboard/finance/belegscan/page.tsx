import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

/** Legacy-Route: Belegscan öffnet nur noch das Modal auf Ausgabenbelegen. */
export default function BelegscanPageRedirect() {
  redirect(`${Routes.finance.expenseReceipts}?scan=1`);
}
