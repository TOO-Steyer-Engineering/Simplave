/**
 * Zeitzone des Browsers (IANA, z. B. „Europe/Berlin“). Die Zeiterfassung zeigt und speichert
 * Uhrzeiten in dieser Zone; serverseitig erzeugte Dokumente (Stundenzettel, Verlauf) bekommen
 * sie mit, damit dort dieselben Uhrzeiten stehen wie in der Liste.
 */
export function browserTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}
