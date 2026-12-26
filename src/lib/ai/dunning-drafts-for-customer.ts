import type { AiDraftView } from "@/components/ai/ai-draft-view";

/** Nur Entwürfe des gewählten Kunden — die Dropdown-Auswahl steuert die Liste. */
export function dunningDraftsForCustomer(
  drafts: readonly AiDraftView[],
  customerId: string,
): AiDraftView[] {
  if (!customerId) return [];
  return drafts.filter((draft) => draft.entityId === customerId);
}
