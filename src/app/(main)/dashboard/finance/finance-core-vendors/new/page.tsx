import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

/** Legacy-Route — Neuanlage erfolgt per Modal auf der Lieferantenliste. */
export default function NewVendorPage() {
  redirect(Routes.finance.vendors);
}
