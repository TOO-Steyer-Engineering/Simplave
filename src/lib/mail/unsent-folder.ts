/** Virtueller Ordner „Nicht gesendet“ in der Mail-Ansicht (kein echter Postfach-Ordner). */
export const UNSENT_FOLDER_ID = "__unsent__";

export function isUnsentFolder(folderId: string | null | undefined): boolean {
  return folderId === UNSENT_FOLDER_ID;
}

export type UnsentMessageItem = {
  id: string;
  account_id: string;
  subject: string | null;
  send_status: "queued" | "sending" | "failed";
  send_error: string | null;
  created_at: string;
  has_attachments: boolean;
  to: string[];
};

/** Fehlertext des Postfachs in einer Zeile für die Liste (Meldung aus Graph-JSON herausgelöst). */
export function shortSendError(error: string | null, max = 120): string {
  if (!error) return "";
  const graph = error.match(/^Graph send rejected:\s*([\s\S]*)$/);
  let text = error;
  if (graph) {
    const detail = graph[1].match(/"message"\s*:\s*"((?:[^"\\]|\\.)*)"/)?.[1] ?? graph[1];
    text = `Microsoft hat den Versand abgelehnt: ${detail}`;
  }
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine;
}
