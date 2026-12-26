import { Routes } from "@/lib/routes";

export type DocumentsHubSectionKey = "workflow" | "document_type" | "registry" | "platform";

export type DocumentsHubTableRow = {
  id: string;
  sectionKey: DocumentsHubSectionKey;
  sectionLabel: string;
  title: string;
  description: string;
  href: string;
  searchText: string;
};

export type DocumentsHubTableLabels = {
  sectionWorkflow: string;
  sectionDocumentTypes: string;
  sectionRegistry: string;
  sectionPlatform: string;
  linkInbox: string;
  linkInboxDesc: string;
  linkOperations: string;
  linkOperationsDesc: string;
  linkRegistry: string;
  linkRegistryDesc: string;
  linkDeliveryNotes: string;
  linkDeliveryNotesDesc: string;
  linkProforma: string;
  linkProformaDesc: string;
  linkReceipts: string;
  linkReceiptsDesc: string;
  linkExpenseReceipts: string;
  linkExpenseReceiptsDesc: string;
  linkPaymentConfirmations: string;
  linkPaymentConfirmationsDesc: string;
  linkPlatform: string;
  linkPlatformDesc: string;
  openLink: string;
};

export function buildDocumentsHubTableRows(labels: DocumentsHubTableLabels): DocumentsHubTableRow[] {
  const rows: DocumentsHubTableRow[] = [
    {
      id: "inbox",
      sectionKey: "workflow",
      sectionLabel: labels.sectionWorkflow,
      title: labels.linkInbox,
      description: labels.linkInboxDesc,
      href: `${Routes.finance.documents}/inbox`,
      searchText: `${labels.linkInbox} ${labels.linkInboxDesc}`,
    },
    {
      id: "operations",
      sectionKey: "workflow",
      sectionLabel: labels.sectionWorkflow,
      title: labels.linkOperations,
      description: labels.linkOperationsDesc,
      href: `${Routes.finance.documents}/operations`,
      searchText: `${labels.linkOperations} ${labels.linkOperationsDesc}`,
    },
    {
      id: "delivery-notes",
      sectionKey: "document_type",
      sectionLabel: labels.sectionDocumentTypes,
      title: labels.linkDeliveryNotes,
      description: labels.linkDeliveryNotesDesc,
      href: Routes.finance.deliveryNotes,
      searchText: `${labels.linkDeliveryNotes} ${labels.linkDeliveryNotesDesc}`,
    },
    {
      id: "proforma",
      sectionKey: "document_type",
      sectionLabel: labels.sectionDocumentTypes,
      title: labels.linkProforma,
      description: labels.linkProformaDesc,
      href: Routes.finance.proformaInvoices,
      searchText: `${labels.linkProforma} ${labels.linkProformaDesc}`,
    },
    {
      id: "receipts",
      sectionKey: "document_type",
      sectionLabel: labels.sectionDocumentTypes,
      title: labels.linkReceipts,
      description: labels.linkReceiptsDesc,
      href: Routes.finance.receipts,
      searchText: `${labels.linkReceipts} ${labels.linkReceiptsDesc}`,
    },
    {
      id: "expense-receipts",
      sectionKey: "document_type",
      sectionLabel: labels.sectionDocumentTypes,
      title: labels.linkExpenseReceipts,
      description: labels.linkExpenseReceiptsDesc,
      href: Routes.finance.expenseReceipts,
      searchText: `${labels.linkExpenseReceipts} ${labels.linkExpenseReceiptsDesc}`,
    },
    {
      id: "payment-confirmations",
      sectionKey: "document_type",
      sectionLabel: labels.sectionDocumentTypes,
      title: labels.linkPaymentConfirmations,
      description: labels.linkPaymentConfirmationsDesc,
      href: Routes.finance.paymentConfirmations,
      searchText: `${labels.linkPaymentConfirmations} ${labels.linkPaymentConfirmationsDesc}`,
    },
    {
      id: "registry",
      sectionKey: "registry",
      sectionLabel: labels.sectionRegistry,
      title: labels.linkRegistry,
      description: labels.linkRegistryDesc,
      href: Routes.finance.documentRegistry,
      searchText: `${labels.linkRegistry} ${labels.linkRegistryDesc}`,
    },
    {
      id: "platform",
      sectionKey: "platform",
      sectionLabel: labels.sectionPlatform,
      title: labels.linkPlatform,
      description: labels.linkPlatformDesc,
      href: Routes.documentsPlatform.root,
      searchText: `${labels.linkPlatform} ${labels.linkPlatformDesc}`,
    },
  ];

  return rows;
}

export const DOCUMENTS_HUB_SECTION_ORDER: readonly DocumentsHubSectionKey[] = [
  "workflow",
  "document_type",
  "registry",
  "platform",
];

export function defaultDocumentsHubSectionOrder(
  a: DocumentsHubTableRow,
  b: DocumentsHubTableRow,
): number {
  const ai = DOCUMENTS_HUB_SECTION_ORDER.indexOf(a.sectionKey);
  const bi = DOCUMENTS_HUB_SECTION_ORDER.indexOf(b.sectionKey);
  if (ai !== bi) return ai - bi;
  return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
}

export type DocumentsHubBrowseRow = DocumentsHubTableRow & {
  showSectionCell: boolean;
  sectionRowSpan: number;
};

export function annotateDocumentsHubSectionSpans(
  rows: readonly DocumentsHubTableRow[],
): DocumentsHubBrowseRow[] {
  const result: DocumentsHubBrowseRow[] = [];
  let i = 0;
  while (i < rows.length) {
    const sectionKey = rows[i].sectionKey;
    let span = 1;
    while (i + span < rows.length && rows[i + span].sectionKey === sectionKey) span += 1;
    for (let j = 0; j < span; j++) {
      result.push({
        ...rows[i + j],
        showSectionCell: j === 0,
        sectionRowSpan: span,
      });
    }
    i += span;
  }
  return result;
}
