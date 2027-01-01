/** Beschreibt /api/mcp als geschützte Ressource (RFC 9728) und nennt den Anmeldeserver. */
import { mcpJson, mcpPreflight } from "@/lib/mcp/http";
import { MCP_SCOPE } from "@/lib/mcp/oauth.server";
import { mcpPublicOrigin, mcpResourceUrl } from "@/lib/mcp/public-origin.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  const origin = mcpPublicOrigin(request);
  return mcpJson({
    resource: mcpResourceUrl(origin),
    authorization_servers: [origin],
    scopes_supported: [MCP_SCOPE],
    bearer_methods_supported: ["header"],
    resource_name: "Simplave",
  });
}

export const OPTIONS = mcpPreflight;
