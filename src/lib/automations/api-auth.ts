import "server-only";

import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getRuntimeN8nConfig, getRuntimeNodeRedConfig } from "@/lib/database/runtime.server";

/**
 * Authentifizierung der EasyERP-Automations-HTTP-API (/api/automations-api/*).
 *
 * Diese Endpunkte werden NICHT vom Browser/Admin-Session aufgerufen, sondern
 * server-zu-server vom eingebetteten n8n (Node-Paket n8n-nodes-easyerp). Auth
 * erfolgt daher über ein statisches Bearer-Token, das beim n8n-Start generiert
 * und nur serverseitig (runtime-config + Container-ENV) gehalten wird.
 */

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    // Trotzdem einen Vergleich ausführen, um Timing-Leaks der Länge zu mindern.
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/**
 * Prüft den Authorization-Bearer-Header gegen das gespeicherte Automations-Token.
 * Gibt bei Erfolg `null` zurück, andernfalls eine fertige 401/503-Antwort.
 */
export async function requireAutomationApiToken(
  req: Request,
): Promise<NextResponse | null> {
  // Aktive Engine ist Node-RED; das n8n-Token bleibt für die Übergangsphase
  // einer bestehenden n8n-Installation gültig.
  const [nodered, n8n] = await Promise.all([
    getRuntimeNodeRedConfig(),
    getRuntimeN8nConfig(),
  ]);
  const expectedTokens = [nodered?.apiToken?.trim(), n8n?.apiToken?.trim()].filter(
    (t): t is string => Boolean(t),
  );
  if (expectedTokens.length === 0) {
    return NextResponse.json(
      { error: "automation_api_disabled", message: "Automations-API ist nicht konfiguriert." },
      { status: 503 },
    );
  }

  const header = req.headers.get("authorization") ?? "";
  const token = header.replace(/^Bearer\s+/iu, "").trim();
  if (!token || !expectedTokens.some((expected) => timingSafeStringEqual(token, expected))) {
    return NextResponse.json(
      { error: "unauthorized", message: "Ungültiges oder fehlendes API-Token." },
      { status: 401 },
    );
  }
  return null;
}
