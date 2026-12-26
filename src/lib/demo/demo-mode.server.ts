import { headers } from "next/headers";

/**
 * Demo-Modus: aktiv, wenn die Anfrage den Header `x-easyerp-demo: 1` trägt.
 * Diesen Header setzt ausschließlich der Demo-Proxy der Marketing-Site vor der
 * eingebetteten Demo. Direktzugriffe auf die App (Entwicklung, echter Betrieb)
 * tragen ihn nicht → dort ist alles wie gewohnt (Vollzugriff).
 *
 * Bewusst request-basiert (kein globaler Env-Schalter), damit dieselbe Instanz
 * gleichzeitig normal genutzt UND als eingeschränkte Demo eingebettet werden kann.
 */
export async function isDemoMode(): Promise<boolean> {
  try {
    const h = await headers();
    return h.get("x-easyerp-demo") === "1";
  } catch {
    return false;
  }
}
