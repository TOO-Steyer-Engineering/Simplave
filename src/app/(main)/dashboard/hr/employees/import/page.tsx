import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireHrWrite } from "@/lib/permissions/requirePermission";
import ImportPreviewClient from "./ImportPreviewClient";
export default async function EmployeesImportPage() {
 const supabase = await createClient();
 const {
 data: { user },
 } = await supabase.auth.getUser();
 if (!user) redirect("/auth");
 await requireHrWrite(supabase, "/dashboard?error=forbidden");
 return <ImportPreviewClient />;
}
