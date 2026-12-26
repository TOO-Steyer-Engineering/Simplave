import { redirect } from "next/navigation";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { createClient } from "@/lib/database/server";
import { incomingInvoicesHubHref } from "@/lib/nav/module-hub-tabs";

/** Alte /new-URL öffnet denselben Create-Dialog auf der Liste. */
export default async function NewAccountsPayablePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  redirect(incomingInvoicesHubHref({ create: "1" }));
}
