import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import {
  hasPermission,
  PERMISSION_KEYS,
  requireDocumentsPlatformRead,
} from "@/lib/permissions/requirePermission";
import { TreePageHeader, TreePageMain, TreePageSection } from "@/components/layout/tree-page";
import { isDocumentReferenceEntityType } from "@/lib/documents/platform-phase2";
import { fetchEntityDisplayLabel } from "@/lib/documents/entity-link-candidates";
import { fetchDocumentAttachments } from "@/lib/documents/attachment-storage";
import type { AttachmentViewModel } from "@/lib/documents/attachment-types";
import { buildDocumentDetailCurrentFileSectionState } from "@/lib/documents/document-detail-current-file";
import {
  DocumentDetailClient,
  type DocumentDetailRow,
  type SecondaryLinkRow,
  type ValidatedFactRow,
} from "./DocumentDetailClient";

export default async function DocumentPlatformDetailPage({
  params,
}: {
  params: Promise<{ documentId: string }>;
}) {
  const { documentId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireDocumentsPlatformRead(supabase, "/dashboard?error=forbidden");
  const { t } = await getServerTranslator();

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=forbidden");

  const { data: ts } = await supabase
    .from("tenant_settings")
    .select("documents_module_enabled")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!ts?.documents_module_enabled) redirect("/settings/modules/documents");

  const { data: doc, error: docErr } = await supabase
    .schema("core")
    .from("documents")
    .select("id, title, status, primary_entity_type, primary_entity_id, created_at, current_file_id")
    .eq("id", documentId)
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (docErr || !doc) notFound();

  let currentFileVms: AttachmentViewModel[] = [];
  if (doc.current_file_id) {
    currentFileVms = await fetchDocumentAttachments("platform_document", documentId, [String(doc.current_file_id)]);
  }
  const currentFileSection = buildDocumentDetailCurrentFileSectionState(doc.current_file_id, currentFileVms);

  const { data: links } = await supabase
    .schema("core")
    .from("document_secondary_links")
    .select("id, referenced_entity_type, referenced_entity_id")
    .eq("document_id", documentId)
    .order("created_at", { ascending: true });

  const { data: facts } = await supabase
    .schema("core")
    .from("document_validated_facts")
    .select("id, field_key, value_json, validated_at")
    .eq("document_id", documentId)
    .order("field_key", { ascending: true });

  const canManage = await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE);

  let primaryRecordLabel: string | null = null;
  if (
    doc.primary_entity_id &&
    doc.primary_entity_type &&
    doc.primary_entity_type !== "none" &&
    isDocumentReferenceEntityType(doc.primary_entity_type)
  ) {
    primaryRecordLabel = await fetchEntityDisplayLabel(
      supabase,
      tenantId,
      doc.primary_entity_type,
      doc.primary_entity_id
    );
  }

  const linkRows = (links ?? []) as SecondaryLinkRow[];
  const linksWithLabels: SecondaryLinkRow[] = await Promise.all(
    linkRows.map(async (l) => {
      if (!isDocumentReferenceEntityType(l.referenced_entity_type)) {
        return { ...l, displayLabel: null };
      }
      const displayLabel = await fetchEntityDisplayLabel(
        supabase,
        tenantId,
        l.referenced_entity_type,
        l.referenced_entity_id
      );
      return { ...l, displayLabel };
    })
  );

  const docRow = { ...(doc as DocumentDetailRow), primaryRecordLabel };
  const statusText = (() => {
    switch (docRow.status) {
      case "draft":
        return t("documentsPlatform.status.draft");
      case "ingested":
        return t("documentsPlatform.status.ingested");
      case "under_review":
        return t("documentsPlatform.status.under_review");
      case "validated":
        return t("documentsPlatform.status.validated");
      case "archived":
        return t("documentsPlatform.status.archived");
      case "deletion_scheduled":
        return t("documentsPlatform.status.deletion_scheduled");
      default:
        return docRow.status;
    }
  })();

  return (
    <TreePageMain>
      <TreePageHeader title={docRow.title} />
      <TreePageSection>
        <p className="text-xs text-[var(--shell-text-muted)]">
          {t("documentsPlatform.statusLabel")}: {statusText}
        </p>
        <details className="mt-1 text-xs text-[var(--shell-text-muted)]">
          <summary className="cursor-pointer select-none text-[var(--shell-text-muted)] hover:text-[var(--shell-text-secondary)]">
            {t("documentsPlatform.detail.technicalReferenceSummary")}
          </summary>
          <p className="mt-1 font-mono text-[11px] break-all text-[var(--shell-text-secondary)]">{docRow.id}</p>
        </details>
      </TreePageSection>
      <TreePageSection variant="structured">
        <DocumentDetailClient
          document={docRow}
          currentFileSection={currentFileSection}
          links={linksWithLabels}
          facts={(facts ?? []) as ValidatedFactRow[]}
          canManage={canManage}
        />
      </TreePageSection>
    </TreePageMain>
  );
}
