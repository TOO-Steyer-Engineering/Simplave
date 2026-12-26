import "server-only";

/**
 * PDF aus HTML mit echtem Chrome (Gotenberg-Container, `scripts/prod/ensure-gotenberg.sh`):
 * druckt Briefpapiere genau wie die Vorschau im Browser. Läuft er nicht, liefert
 * `printHtmlWithGotenberg` null und der Aufrufer nimmt den eingebauten Renderer.
 */

const DEFAULT_URL = "http://127.0.0.1:3010";
const TIMEOUT_MS = 45_000;

export type GotenbergMargin = { top: number; right: number; bottom: number; left: number };

export type GotenbergPrint = {
  /** Vollständiges HTML; Bilder als Data-URI (Chrome lädt im Container nichts nach). */
  html: string;
  /** Seitenrand in CSS-Pixeln (96 dpi). */
  margin: GotenbergMargin;
  /** Vollständiges HTML der Fußzeile; Klassen `pageNumber` und `totalPages` füllt Chrome. */
  footerHtml?: string;
  title?: string;
};

export function gotenbergUrl(): string | null {
  const raw = process.env.GOTENBERG_URL?.trim();
  if (raw === "off" || raw === "0") return null;
  return (raw || DEFAULT_URL).replace(/\/+$/, "");
}

/** Formularfelder für `/forms/chromium/convert/html` (A4, Ränder in px). */
export function gotenbergFields({ margin, title }: GotenbergPrint): Record<string, string> {
  return {
    paperWidth: "210mm",
    paperHeight: "297mm",
    marginTop: `${margin.top}px`,
    marginRight: `${margin.right}px`,
    marginBottom: `${margin.bottom}px`,
    marginLeft: `${margin.left}px`,
    printBackground: "true",
    preferCssPageSize: "false",
    ...(title ? { metadata: JSON.stringify({ Title: title, Creator: "Simplave" }) } : {}),
  };
}

export async function printHtmlWithGotenberg(input: GotenbergPrint): Promise<Uint8Array | null> {
  const base = gotenbergUrl();
  if (!base) return null;
  const form = new FormData();
  form.append("files", new Blob([input.html], { type: "text/html" }), "index.html");
  if (input.footerHtml) form.append("files", new Blob([input.footerHtml], { type: "text/html" }), "footer.html");
  for (const [key, value] of Object.entries(gotenbergFields(input))) form.append(key, value);
  try {
    const res = await fetch(`${base}/forms/chromium/convert/html`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      console.warn(`[pdf] Gotenberg antwortet ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return null;
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    return bytes.byteLength > 0 ? bytes : null;
  } catch (err) {
    console.warn("[pdf] Gotenberg nicht erreichbar:", err instanceof Error ? err.message : err);
    return null;
  }
}
