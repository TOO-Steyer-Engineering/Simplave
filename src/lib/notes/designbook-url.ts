/** Öffentliche Penpot-Adresse für den Designbook-Bereich im Notizbuch. */
export function designbookFrameUrl(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Startseite auf dem Designbook-Host: übergibt die Simplave-Sitzung, ohne Penpot-Login. */
export function designbookSessionUrl(raw: string | null | undefined): string | null {
  const frame = designbookFrameUrl(raw);
  if (!frame) return null;
  const url = new URL(frame);
  url.pathname = "/easyerp-session";
  url.search = "";
  url.hash = "";
  return url.toString();
}
