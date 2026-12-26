import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import {
  TreePageMain,
  TreePageSection,
  treePageSectionStackClass,
} from "@/components/layout/tree-page";
import {
  listDocumentTypes,
  listTemplates,
  type DocumentTypeRow,
  type TemplateListItem,
} from "./actions";
import { TemplatesLibraryClient } from "./TemplatesLibraryClient";

export default async function TemplatesLibraryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const [docTypesRes, templatesRes] = await Promise.all([listDocumentTypes(), listTemplates()]);

  const docTypes: DocumentTypeRow[] = docTypesRes.ok ? docTypesRes.data : [];
  const templates: TemplateListItem[] = templatesRes.ok ? templatesRes.data : [];
  const loadError = !docTypesRes.ok ? docTypesRes : !templatesRes.ok ? templatesRes : null;

  return (
    <TreePageMain>
      <TreePageSection variant="structured" className={treePageSectionStackClass}>
        <div className="flex min-h-0 flex-1 flex-col">
          <TemplatesLibraryClient docTypes={docTypes} templates={templates} loadError={loadError} />
        </div>
      </TreePageSection>
    </TreePageMain>
  );
}
