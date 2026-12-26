import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { TreePageHeader, TreePageMain } from "@/components/layout/tree-page";
import { listDocumentTextTemplates } from "@/lib/finance/document-texts.server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";

import { DocumentTextsClient } from "./DocumentTextsClient";

export default async function FinanceDocumentTextsPage() {
  const supabase = await createClient();
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const { t } = await getServerTranslator();
  const [templates, canEdit] = await Promise.all([
    listDocumentTextTemplates(supabase),
    hasAnyPermission(supabase, ["finance.write", "finance.manage"]),
  ]);
  return (
    <TreePageMain>
      <TreePageHeader title={t("financeOffers.texts.settingsTitle")} />
      <DocumentTextsClient initial={templates} canEdit={canEdit} />
    </TreePageMain>
  );
}
