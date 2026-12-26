import { describe, expect, it } from "vitest";
import {
  annotateDocumentsHubSectionSpans,
  buildDocumentsHubTableRows,
  defaultDocumentsHubSectionOrder,
} from "@/lib/finance/documents-hub-table-rows";

const labels = {
  sectionWorkflow: "Workflow",
  sectionDocumentTypes: "Types",
  sectionRegistry: "Registry",
  sectionPlatform: "Platform",
  linkInbox: "Inbox",
  linkInboxDesc: "Inbox desc",
  linkOperations: "Operations",
  linkOperationsDesc: "Ops desc",
  linkRegistry: "Registry",
  linkRegistryDesc: "Reg desc",
  linkDeliveryNotes: "Delivery notes",
  linkDeliveryNotesDesc: "DN desc",
  linkProforma: "Proforma",
  linkProformaDesc: "PF desc",
  linkReceipts: "Receipts",
  linkReceiptsDesc: "RC desc",
  linkExpenseReceipts: "Expense",
  linkExpenseReceiptsDesc: "ER desc",
  linkPaymentConfirmations: "Payment conf",
  linkPaymentConfirmationsDesc: "PC desc",
  linkPlatform: "Platform",
  linkPlatformDesc: "PL desc",
  openLink: "Open",
};

describe("buildDocumentsHubTableRows", () => {
  it("includes all navigation targets", () => {
    const rows = buildDocumentsHubTableRows(labels);
    expect(rows.length).toBe(9);
    expect(rows.map((r) => r.id)).toContain("delivery-notes");
    expect(rows.map((r) => r.id)).toContain("registry");
  });

  it("groups sections when sorted by default order", () => {
    const rows = buildDocumentsHubTableRows(labels).sort(defaultDocumentsHubSectionOrder);
    const grouped = annotateDocumentsHubSectionSpans(rows);
    const workflowRows = grouped.filter((r) => r.sectionKey === "workflow");
    expect(workflowRows[0]?.showSectionCell).toBe(true);
    expect(workflowRows[0]?.sectionRowSpan).toBe(2);
    expect(workflowRows[1]?.showSectionCell).toBe(false);
  });
});
