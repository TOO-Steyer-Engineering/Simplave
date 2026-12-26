/** Öffentliche App-URL für Aufrufe Worker → Next.js (leer, wenn nicht gesetzt). */
export function appBaseUrl(): string {
  return (
    process.env.EASYERP_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.EASYERP_APP_URL ??
    ""
  )
    .trim()
    .replace(/\/+$/u, "");
}
