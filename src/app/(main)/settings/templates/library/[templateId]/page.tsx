import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { getTenantContext } from "@/lib/getTenantContext";
import { listCompanyBankAccountsForTenant } from "@/lib/company/company-banking";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
  treePageSectionStackClass,
} from "@/components/layout/tree-page";
import { getTemplateDetail, listDocumentTypes, type DocumentTypeRow, type TemplateDetailData } from "../actions";
import { TemplateDetailClient } from "./TemplateDetailClient";

export default async function TemplatesLibraryDetailPage({
  params,
}: {
  params: Promise<{ templateId: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { templateId } = await params;
  const { profile } = await getTenantContext();

  const [detailRes, docTypesRes, customersRes, accounts] = await Promise.all([
    getTemplateDetail(templateId),
    listDocumentTypes(),
    supabase
      .from("finance_customers")
      .select("id, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    listCompanyBankAccountsForTenant(supabase, profile.tenant_id),
  ]);

  if (!detailRes.ok) {
    notFound();
  }

  const detail: TemplateDetailData = detailRes.data;
  const docTypes: DocumentTypeRow[] = docTypesRes.ok ? docTypesRes.data : [];
  const customers = (customersRes.data ?? []).map((c) => ({
    id: c.id,
    name: c.name ?? c.id,
  }));

  const { t } = await getServerTranslator();

  return (
    <TreePageMain>
      <TreePageHeader title={`${t("templates.detail.title")} – ${detail.name}`} />
      <TreePageSection variant="structured" className={treePageSectionStackClass}>
        <TemplateDetailClient
          detail={detail}
          docTypes={docTypes}
          customers={customers}
          companyBankAccounts={accounts}
        />
      </TreePageSection>
    </TreePageMain>
  );
}
