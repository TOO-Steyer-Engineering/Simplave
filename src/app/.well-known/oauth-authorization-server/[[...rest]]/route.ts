/** OAuth-Metadaten für die Claude-Anbindung (auch unter /.well-known/oauth-authorization-server/api/mcp). */
import { mcpJson, mcpPreflight } from "@/lib/mcp/http";
import { authorizationServerMetadata } from "@/lib/mcp/oauth.server";
import { mcpPublicOrigin } from "@/lib/mcp/public-origin.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  return mcpJson(authorizationServerMetadata(mcpPublicOrigin(request)));
}

export const OPTIONS = mcpPreflight;
