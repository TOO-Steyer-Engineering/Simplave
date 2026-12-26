/**
 * Discovery fuer oCIS. Absichtlich ohne Sitzungspruefung: oCIS ruft diesen
 * Pfad serverseitig ab, und das Dokument enthaelt ausschliesslich oeffentliche
 * Angaben. src/proxy.ts fuehrt eine Positivliste angemeldeter Praefixe
 * (/dashboard, /company, /settings, /support) und fasst diesen Pfad nicht an --
 * die Route ist ohne Aenderung an der Absicherung anderer Routen erreichbar.
 */
import { getFilesProviderConfig } from "@/lib/files/config-cache.server";
import { buildOpenIdConfiguration } from "@/lib/files/oidc-metadata";

export const dynamic = "force-dynamic";

export async function GET() {
  const { issuerUrl } = await getFilesProviderConfig();
  if (!issuerUrl) return new Response("Not found", { status: 404 });
  return Response.json(buildOpenIdConfiguration(issuerUrl), {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
