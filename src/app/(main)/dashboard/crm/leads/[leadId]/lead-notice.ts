/**
 * Statusmeldungen, die die Lead-Aktionen per redirect(...?ok=/?error=) hinterlassen.
 *
 * Deckt alle Codes ab, die `crm/actions.ts` auf DIESE Seite (Lead-Detail) zurückleitet — auch
 * die aus `updateLead`/`createLeadFromDialog` (Review-Befund I2). Codes, die auf die Lead-Liste
 * oder auf Kunden-/Opportunity-Seiten führen (missing_id, missing_lead, not_found,
 * das `ok=created` aus `convertLeadToOpportunity`, …), gehören nicht hierher.
 * `ok=converted` / `ok=exists` aus `convertLeadToCustomer` landen hier, wenn der Nutzer
 * kein Finance-Lesen hat (Redirect über `convertLeadToCustomerRedirectHref`).
 *
 * Duplicate-Key-Check (vor dem Anlegen neuer Keys durchgeführt, siehe Report):
 * - `company_required` deckt sich inhaltlich mit dem bereits vorhandenen
 *   `crm.leads.errors.companyRequired` (clientseitige Pflichtfeld-Prüfung in
 *   `LeadCreateDialog.tsx` für denselben Sachverhalt „Lead ohne Firmenname") → wiederverwendet,
 *   kein neuer Key.
 * - `update_failed`/`ok=updated` decken sich mit den projektweiten Save-Feedback-Keys
 *   `saveState.feedback.saveFailed`/`saveState.feedback.saved` (bereits in PipelineBoardClient,
 *   TasksKanbanBoard, MailCalendarClient, SaveFeedbackProvider verwendet) → wiederverwendet,
 *   kein neuer Key.
 * - `created` (neuer Lead angelegt) hat keine Entsprechung im Sprachbaum → neuer Key
 *   `crm.leads.notice.created` in allen acht Sprachdateien ergänzt.
 */
const ERROR_KEYS: Record<string, string> = {
  activity_failed: "crm.leads.notice.activityFailed",
  customer_failed: "crm.leads.notice.customerFailed",
  opportunity_failed: "crm.leads.notice.opportunityFailed",
  company_required: "crm.leads.errors.companyRequired",
  update_failed: "saveState.feedback.saveFailed",
};

const OK_KEYS: Record<string, string> = {
  activity_added: "crm.leads.notice.activityAdded",
  created: "crm.leads.notice.created",
  updated: "saveState.feedback.saved",
  converted: "crm.leads.notice.convertedToCustomer",
  exists: "crm.leads.notice.customerExists",
};

export function leadNoticeMessageKey(params: {
  ok?: string;
  error?: string;
}): { tone: "success" | "error"; key: string } | null {
  // Widersprüchliche Parameter: der Fehler ist die wichtigere Nachricht.
  const errorKey = params.error ? ERROR_KEYS[params.error] : undefined;
  if (errorKey) return { tone: "error", key: errorKey };

  const okKey = params.ok ? OK_KEYS[params.ok] : undefined;
  if (okKey) return { tone: "success", key: okKey };

  // Unbekannte Codes nicht anzeigen — sie sind für Nutzer bedeutungslos.
  return null;
}
