/**
 * Claims zum vorgelegten Token. oCIS ruft das serverseitig auf, solange
 * PROXY_OIDC_SKIP_USER_INFO=false gesetzt ist -- gemessen bei fast jeder
 * Anfrage, mehrfach fuer dieselbe Person. Der Endpunkt liegt damit im heissen
 * Pfad jeder Dateioperation und beantwortet die Anfrage allein aus dem Token,
 * ohne die ERP-Datenbank zu befragen. Auch die Konfiguration kommt nicht je
 * Abruf von der Platte, sondern aus dem prozesslokalen Zwischenspeicher -- und
 * daraus nur der Ausschnitt ohne privaten Schluessel.
 *
 * roles fehlt hier absichtlich: oCIS fuehrt Token- und userinfo-Claims
 * zusammen, die Rollenzuordnung greift am Token.
 */
import { getFilesProviderConfig } from "@/lib/files/config-cache.server";
import { verifyFilesAccessToken } from "@/lib/files/oidc-tokens";

export const dynamic = "force-dynamic";

/**
 * Die Adresse ist fuer jede Person dieselbe, der Inhalt nicht: ohne no-store
 * duerfte ein Zwischenspeicher auf dem Weg die Claims einer Person an die
 * naechste ausliefern.
 */
const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET(request: Request) {
  const { issuerUrl, signingKeyPublicPem } = await getFilesProviderConfig();
  if (!signingKeyPublicPem || !issuerUrl) {
    return new Response("Not found", { status: 404 });
  }

  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token) return new Response("Unauthorized", { status: 401, headers: NO_STORE });

  const claims = verifyFilesAccessToken(token, signingKeyPublicPem, { issuerUrl });
  if (!claims) return new Response("Unauthorized", { status: 401, headers: NO_STORE });

  return Response.json(
    {
      sub: claims.sub,
      preferred_username: claims.sub,
      email: claims.email,
      name: claims.name,
    },
    { headers: NO_STORE },
  );
}
