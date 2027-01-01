import { validateAuthorizeRequest } from "@/lib/mcp/oauth.server";
import { mcpPublicOrigin } from "@/lib/mcp/public-origin.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * OAuth-Autorisierung: prüft die Anfrage und leitet auf die Bestätigungsseite in Simplave weiter.
 * Dort meldet sich die Person an (inkl. zweitem Faktor) und bestätigt die Verbindung.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const check = await validateAuthorizeRequest(url.searchParams);
  if (!check.ok) {
    return new Response(`Simplave: invalid authorization request (${check.reason}).`, {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const target = new URL("/dashboard/connect/claude", mcpPublicOrigin(request));
  target.search = url.search;
  return Response.redirect(target.toString(), 302);
}
