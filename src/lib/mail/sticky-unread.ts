/**
 * Outlook-Verhalten: im Filter „Ungelesen“ bleibt die geoeffnete Mail in der
 * Liste, bis eine andere Nachricht ausgewaehlt wird.
 */
export function mergeStickyUnreadList<T extends { id: string }>(
  messages: T[],
  sticky: T | null,
  selectedId: string | null,
  unreadFilter: boolean,
): T[] {
  if (!unreadFilter || !sticky || sticky.id !== selectedId) return messages;
  if (messages.some((row) => row.id === sticky.id)) {
    return messages.map((row) => (row.id === sticky.id ? sticky : row));
  }
  return [sticky, ...messages];
}
