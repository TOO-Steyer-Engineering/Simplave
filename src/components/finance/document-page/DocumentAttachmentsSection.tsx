import { DocumentAttachmentsPanel } from "@/components/finance/document-page/DocumentAttachmentsPanel";
import { getServerTranslator } from "@/i18n/server";
import { getAttachmentRuleSet } from "@/lib/documents/attachment-category-rules";
import type { AttachmentCategoryCode } from "@/lib/documents/attachment-category-types";
import { getAllowedActionsForStatus } from "@/lib/documents/attachment-policy";
import { fetchDocumentAttachments } from "@/lib/documents/attachment-storage";
import { DOCUMENT_DETAIL_SECTION_TITLE_CLASS } from "@/lib/ui/document-detail-chrome";

/** Abschnitt „Anhänge“ im Inhalt einer Belegseite (z. B. die Bestellung des Kunden an der AB). */
export async function DocumentAttachmentsSection({
  documentType,
  documentId,
  status,
  tenantId,
  canWrite,
}: {
  documentType: string;
  documentId: string;
  status: string;
  tenantId: string;
  canWrite: boolean;
}) {
  const { t } = await getServerTranslator();
  const items = await fetchDocumentAttachments(documentType, documentId, [], tenantId).catch(() => []);
  return (
    <section className="space-y-3" data-document-attachments>
      <h2 className={DOCUMENT_DETAIL_SECTION_TITLE_CLASS}>{t("financeDocumentPage.attachments")}</h2>
      <DocumentAttachmentsPanel
        items={items}
        documentType={documentType}
        documentId={documentId}
        status={status}
        canWrite={canWrite}
        allowedActions={getAllowedActionsForStatus(documentType, status)}
        allowedCategories={getAttachmentRuleSet(documentType).allowedCategories as AttachmentCategoryCode[]}
      />
    </section>
  );
}
