import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
  treePageSectionStackClass,
} from "@/components/layout/tree-page";
import { listDocumentTypes, type DocumentTypeRow } from "../actions";
import { TemplatesLibraryNewClient } from "./TemplatesLibraryNewClient";

type CustomerOption = { id: string; name: string };

export default async function TemplatesLibraryNewPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const [docTypesRes, customersRes] = await Promise.all([
    listDocumentTypes(),
    supabase
      .from("finance_customers")
      .select("id, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
  ]);

  const docTypes: DocumentTypeRow[] = docTypesRes.ok ? docTypesRes.data : [];
  const customers: CustomerOption[] = (customersRes.data ?? []).map((c) => ({
    id: c.id,
    name: c.name ?? c.id,
  }));

  const { t } = await getServerTranslator();

  return (
    <TreePageMain>
      <TreePageHeader title={t("templates.create.title")} />
      <TreePageSection variant="structured" className={treePageSectionStackClass}>
        <TemplatesLibraryNewClient docTypes={docTypes} customers={customers} />
      </TreePageSection>
    </TreePageMain>
  );
}
