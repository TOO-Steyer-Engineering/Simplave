/**
 * Angezeigter Status einer Auftragsbestätigung: Die AB bleibt in der Datenbank „open“, bis sie
 * abgeschlossen wird; nach dem ersten Versand (sent_at) zeigt die Oberfläche „sent“ (Versendet).
 */
export function orderDisplayStatus(status: string, sentAt: string | null | undefined): string {
  return status === "open" && sentAt ? "sent" : status;
}
