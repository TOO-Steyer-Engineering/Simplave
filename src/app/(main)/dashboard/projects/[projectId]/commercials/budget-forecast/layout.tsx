import { createClient } from "@/lib/database/server";
import { requireProjectsRead } from "@/lib/permissions/requirePermission";

export default async function BudgetForecastLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  return <>{children}</>;
}
