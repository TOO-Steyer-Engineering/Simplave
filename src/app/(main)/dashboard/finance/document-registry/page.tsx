import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { DocumentRegistryClient } from "./DocumentRegistryClient";
import { loadDocumentRegistryEntries } from "./load-document-registry";

export default async function DocumentRegistryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { t } = await getServerTranslator();
  const entries = await loadDocumentRegistryEntries(t);

  return <DocumentRegistryClient entries={entries} />;
}
