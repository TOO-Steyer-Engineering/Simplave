import { mcpJson, mcpPreflight } from "@/lib/mcp/http";
import { registerMcpClient } from "@/lib/mcp/oauth.server";
import { checkRateLimit } from "@/lib/mcp/rate-limit.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Dynamic Client Registration: Claude meldet sich hier einmal als Client an. */
export async function POST(request: Request) {
  if (!checkRateLimit(request, "register", 20)) return mcpJson({ error: "rate_limited" }, { status: 429 });
  const body = await request.json().catch(() => null);
  const result = await registerMcpClient(body);
  if ("error" in result) return mcpJson(result, { status: 400 });
  return mcpJson(
    {
      client_id: result.client_id,
      client_name: result.client_name ?? undefined,
      redirect_uris: result.redirect_uris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      client_id_issued_at: Math.floor(Date.now() / 1000),
    },
    { status: 201 },
  );
}

export const OPTIONS = mcpPreflight;
