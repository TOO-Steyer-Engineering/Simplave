import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { FinanceAuditClient } from "./FinanceAuditClient";
import { loadFinanceAuditRows } from "./load-finance-audit";

export default async function AuditPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const logs = await loadFinanceAuditRows();

  return <FinanceAuditClient logs={logs} />;
}
