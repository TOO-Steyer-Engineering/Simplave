import { mcpJson, mcpPreflight } from "@/lib/mcp/http";
import { exchangeMcpToken } from "@/lib/mcp/oauth.server";
import { checkRateLimit } from "@/lib/mcp/rate-limit.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!checkRateLimit(request, "token", 60)) return mcpJson({ error: "rate_limited" }, { status: 429 });
  const type = request.headers.get("content-type") ?? "";
  let form: URLSearchParams;
  if (type.includes("application/json")) {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    form = new URLSearchParams(
      Object.entries(body).filter((e): e is [string, string] => typeof e[1] === "string"),
    );
  } else {
    form = new URLSearchParams(await request.text());
  }
  const result = await exchangeMcpToken(form);
  if ("error" in result) return mcpJson(result, { status: result.error === "server_error" ? 500 : 400 });
  return mcpJson(result);
}

export const OPTIONS = mcpPreflight;
