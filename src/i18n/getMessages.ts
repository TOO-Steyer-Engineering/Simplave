/**
 * Lädt die vollständigen i18n-Nachrichten für eine Locale.
 * Nutzt loadMessages aus server.ts für vollständige Übersetzungen
 * (common, nav, plus, calendar, etc.) für alle unterstützten Sprachen.
 */
export async function getMessagesForLocale(locale: string) {
  const { loadMessages } = await import("./server");
  return loadMessages(locale || "de-DE");
}
