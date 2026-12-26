import { atlasCreateHref } from "@/lib/ai/atlas-create-href";
import type { AtlasDialogId } from "@/lib/ai/atlas-follow-up";
import { financeDeliveryNoteNewFromOrderHref, Routes } from "@/lib/routes";

/** Deep-Link für Atlas-Dialoge, die eine Seite öffnen. `null` = In-Place-Dialog. */
export function atlasDialogNavigateHref(
  dialogId: AtlasDialogId,
  prefill: Record<string, string> = {},
): string | null {
  switch (dialogId) {
    case "task_create":
      return null;
    case "delivery_note_new":
      return financeDeliveryNoteNewFromOrderHref({
        orderId: prefill.orderId,
        customerId: prefill.customerId,
      });
    case "project_create":
      return atlasCreateHref(Routes.projects.list);
    case "crm_lead_create":
      return atlasCreateHref(Routes.crm.leads, {
        ...(prefill.company ? { company: prefill.company } : {}),
        ...(prefill.contact ? { contact: prefill.contact } : {}),
      });
    case "crm_opportunity_create":
      return Routes.crm.opportunities;
    case "crm_pipeline_open":
      return Routes.crm.pipeline;
    case "project_milestone_open":
      return prefill.projectId
        ? Routes.projects.projectPlanMilestones(prefill.projectId)
        : Routes.projects.reportsMilestones;
    case "note_create":
      return atlasCreateHref(Routes.notes.root, prefill.title ? { title: prefill.title } : {});
    case "mail_compose":
      return Routes.mail.root;
    case "inventory_article_create":
      return atlasCreateHref(Routes.inventory.articles);
    case "inventory_movement_create":
      return atlasCreateHref(Routes.inventory.movements);
    case "receipt_scan_open":
      return `${Routes.finance.expenseReceipts}?scan=1`;
    case "document_summarize_open":
      return null;
    default:
      return null;
  }
}
