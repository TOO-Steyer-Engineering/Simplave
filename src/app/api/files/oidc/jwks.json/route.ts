/**
 * Oeffentlicher Signaturschluessel. Nur der oeffentliche Teil -- der private
 * Schluessel liegt in data/runtime-config.json und wird nie ausgeliefert
 * (Sicherheitsauflage 7). publicJwkFromPem waehlt die Felder ausdruecklich aus,
 * statt den files-Block weiterzugeben; ein RSA-JWK traegt seine Geheimnisse in
 * d, p, q, dp, dq und qi.
 *
 * Ohne Sitzungspruefung, weil oCIS die JWKS serverseitig abruft.
 */
import { getFilesProviderConfig } from "@/lib/files/config-cache.server";
import { publicJwkFromPem } from "@/lib/files/signing-key";

export const dynamic = "force-dynamic";

export async function GET() {
  const { signingKeyPublicPem, signingKeyId } = await getFilesProviderConfig();
  if (!signingKeyPublicPem || !signingKeyId) {
    return new Response("Not found", { status: 404 });
  }
  return Response.json(
    { keys: [publicJwkFromPem(signingKeyPublicPem, signingKeyId)] },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
