import { MCP_CORS_HEADERS, mcpPreflight } from "@/lib/mcp/http";
import { handleMcpPost } from "@/lib/mcp/server.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 120;

/** MCP-Endpunkt für Claude (Streamable HTTP, ohne Sitzung). Anmeldung per OAuth-Bearer. */
export function POST(request: Request) {
  return handleMcpPost(request);
}

/** Kein Server-Sent-Events-Kanal: alle Antworten kommen direkt auf die POST-Anfrage. */
export function GET() {
  return new Response(null, { status: 405, headers: { ...MCP_CORS_HEADERS, Allow: "POST" } });
}

export function DELETE() {
  return new Response(null, { status: 405, headers: { ...MCP_CORS_HEADERS, Allow: "POST" } });
}

export const OPTIONS = mcpPreflight;
