import Link from "next/link";
import type { ReactNode } from "react";

import { DocumentLinksCard, DocumentSideCard } from "@/components/finance/document-page/DocumentPageShell";
import { EntityNotesPanel } from "@/components/notes/EntityNotesPanel";
import { ArchivePdfButton } from "@/components/finance/document-page/ArchivePdfButton";
import { getServerTranslator } from "@/i18n/server";
import type { DocumentLinkRow } from "@/lib/finance/document-links.server";

const STATUS_PREFIX: Record<DocumentLinkRow["kind"], string> = {
  offer: "financeOffers.status.",
  order: "financeOrders.status.",
  invoice: "financeInvoices.status.",
  credit_note: "financeCreditNotes.status.",
  dunning: "financeDunning.status.",
  delivery_note: "financeDeliveryNotes.status.",
};

/** Rechte Spalte jeder Belegseite: Verknüpft, Dateien, Notizen (+ optional Belegtypisches). */
export async function DocumentPageSide({
  links,
  filesHref,
  notesEntity,
  extra,
}: {
  links: DocumentLinkRow[];
  filesHref: string | null;
  notesEntity: { type: "offer" | "order" | "invoice"; id: string };
  extra?: ReactNode;
}) {
  const { t } = await getServerTranslator();
  const status = (row: DocumentLinkRow) => {
    const key = `${STATUS_PREFIX[row.kind]}${row.status}`;
    const label = t(key);
    return label === key ? null : label;
  };
  return (
    <>
      {extra}
      <DocumentLinksCard
        title={t("financeDocumentPage.linked")}
        emptyLabel={t("financeDocumentPage.linkedEmpty")}
        links={links.map((row) => ({
          id: row.id,
          label: t(`financeDocumentPage.kind.${row.kind}`),
          number: row.number,
          href: row.href,
          statusLabel: status(row),
        }))}
      />
      {filesHref ? (
        <DocumentSideCard title={t("financeDocumentPage.files")} dataAttr="files">
          <div className="space-y-1.5">
            <Link href={filesHref} className="ui-link block text-[13px]">
              {t("files.openInFiles")}
            </Link>
            <ArchivePdfButton kind={notesEntity.type} documentId={notesEntity.id} />
          </div>
        </DocumentSideCard>
      ) : null}
      <DocumentSideCard title={t("financeDocumentPage.notes")} dataAttr="notes">
        <EntityNotesPanel entityType={notesEntity.type} entityId={notesEntity.id} triggerSize="sm" />
      </DocumentSideCard>
    </>
  );
}
