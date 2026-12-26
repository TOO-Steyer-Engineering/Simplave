import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { FinanceDocumentsHubClient } from "./FinanceDocumentsHubClient";

export default async function FinanceDocumentsHubPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  return <FinanceDocumentsHubClient />;
}
