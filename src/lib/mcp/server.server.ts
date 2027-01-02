import "server-only";

import { runWithDelegatedClient } from "@/lib/database/delegated-session.server";
import { createServiceRoleClient } from "@/lib/database/server";

import { MCP_CORS_HEADERS } from "./http";
import { buildDelegatedClient, McpIdentityUnavailableError } from "./identity.server";
import { resolveMcpAccessToken, type McpConnection } from "./oauth.server";
import { mcpPublicOrigin, mcpResourceMetadataUrl } from "./public-origin.server";
import { McpToolError, type McpTool, type McpToolContext } from "./tool-types";
import { MCP_TOOLS } from "./tools";

const SUPPORTED_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INFO = { name: "simplave", title: "Simplave", version: "0.1.0" };

const INSTRUCTIONS = [
  "Simplave is the user's business software (projects, time tracking, offers, invoices, customers, HR, mail).",
  "You act with the signed-in person's own permissions in their active company; use whoami first and switch_company when the user names another company.",
  "Invoices and mails are prepared as drafts. Issuing an invoice or sending a mail cannot be undone: always show the user what will happen and call those tools with confirmed: true only after explicit approval in the chat.",
  "Never invent prices, hours or customer data; read them from Simplave (e.g. the previous invoice of the customer and the signed timesheet).",
  "Time tracking: the user records only their own time (create_time_entry, update_time_entry, delete_time_entry). Times are the user's local wall-clock times: always pass the user's own IANA time zone (ask once if unknown; it need not be the company's). missing_time_entries lists work days without entries (useful for a daily check-in); hours_report gives hours, targets and overtime per employee, customer and project (other employees need HR rights).",
  "Document templates: reusable HTML documents with placeholders live in Simplave (list_document_templates, save_document_template). When the user wants a document again (e.g. a service report), save it as a template with placeholders instead of only handing out a file, check values with fill_document_template and attach the PDF via create_mail_draft template_attachments.",
].join(" ");

type JsonRpcId = string | number | null;
type JsonRpcRequest = { jsonrpc?: string; id?: JsonRpcId; method?: string; params?: Record<string, unknown> };

function rpcResult(id: JsonRpcId, result: unknown) {
  return { jsonrpc: "2.0", id, result };
}

function rpcError(id: JsonRpcId, code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...MCP_CORS_HEADERS, ...headers },
  });
}

function unauthorized(request: Request, error = "invalid_token"): Response {
  const origin = mcpPublicOrigin(request);
  return json({ error }, 401, {
    "WWW-Authenticate": `Bearer realm="simplave", error="${error}", resource_metadata="${mcpResourceMetadataUrl(origin)}"`,
  });
}

function toolListEntry(tool: McpTool) {
  return {
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: tool.inputSchema,
    annotations: { title: tool.title, ...tool.annotations },
  };
}

async function tenantAllowsMcp(tenantId: string | null): Promise<boolean> {
  if (!tenantId) return false;
  const service = await createServiceRoleClient();
  const { data } = await service.from("tenant_settings").select("mcp_enabled").eq("tenant_id", tenantId).maybeSingle();
  return (data as { mcp_enabled?: boolean } | null)?.mcp_enabled === true;
}

async function writeAudit(ctx: McpToolContext, tool: McpTool, args: Record<string, unknown>, outcome: unknown) {
  if (!ctx.tenantId) return;
  try {
    const service = await createServiceRoleClient();
    const safeArgs = Object.fromEntries(
      Object.entries(args).map(([k, v]) => [k, typeof v === "string" && v.length > 300 ? `${v.slice(0, 300)}…` : v]),
    );
    await service.from("audit_log").insert({
      tenant_id: ctx.tenantId,
      actor_user_id: ctx.user.id,
      action: `mcp.${tool.name}`,
      entity_key: "mcp_connection",
      entity_id: ctx.connectionId,
      changes: { args: safeArgs, outcome },
    });
  } catch (error) {
    console.error("mcp audit failed", error instanceof Error ? error.message : error);
  }
}

async function callTool(connection: McpConnection, name: string, args: Record<string, unknown>) {
  const tool = MCP_TOOLS.find((t) => t.name === name);
  if (!tool) return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };

  let identity: Awaited<ReturnType<typeof buildDelegatedClient>>;
  try {
    identity = await buildDelegatedClient({ userId: connection.user_id, aal: connection.aal });
  } catch (error) {
    const reason = error instanceof McpIdentityUnavailableError ? error.message : "identity_failed";
    return { content: [{ type: "text", text: `Simplave could not sign in as this user (${reason}).` }], isError: true };
  }

  return runWithDelegatedClient(identity.client, async () => {
    const { data: tenantId } = await identity.client.rpc("current_tenant_id");
    const ctx: McpToolContext = {
      supabase: identity.client,
      user: identity.user,
      connectionId: connection.id,
      tenantId: typeof tenantId === "string" ? tenantId : null,
    };
    if (!tool.allowWhenDisabled && !(await tenantAllowsMcp(ctx.tenantId))) {
      return {
        content: [
          {
            type: "text",
            text: "Claude is not enabled for the active company. An administrator can turn it on in Simplave under Settings → Integrations → Claude, or use switch_company.",
          },
        ],
        isError: true,
      };
    }
    try {
      const result = await tool.run(args, ctx);
      if (tool.audit) await writeAudit(ctx, tool, args, { ok: true, result: summarize(result) });
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        structuredContent: result && typeof result === "object" && !Array.isArray(result) ? result : { result },
      };
    } catch (error) {
      const message =
        error instanceof McpToolError ? error.message : "Simplave could not complete this step. Nothing further was changed.";
      if (!(error instanceof McpToolError)) console.error(`mcp tool ${tool.name} failed`, error);
      if (tool.audit) await writeAudit(ctx, tool, args, { ok: false, error: message });
      return { content: [{ type: "text", text: message }], isError: true };
    }
  });
}

/** Nur IDs und Nummern ins Protokoll, keine ganzen Inhalte. */
function summarize(result: unknown): unknown {
  if (!result || typeof result !== "object") return null;
  const r = result as Record<string, unknown>;
  const keep = ["id", "invoice_id", "invoice_number", "message_id", "status", "company"];
  return Object.fromEntries(Object.entries(r).filter(([k]) => keep.includes(k)));
}

async function handleMessage(connection: McpConnection, msg: JsonRpcRequest): Promise<unknown | null> {
  const id = msg.id ?? null;
  const isNotification = msg.id === undefined;
  if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return isNotification ? null : rpcError(id, -32600, "Invalid Request");
  }
  switch (msg.method) {
    case "initialize": {
      const requested = typeof msg.params?.protocolVersion === "string" ? msg.params.protocolVersion : "";
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : SUPPORTED_PROTOCOL_VERSIONS[0];
      return rpcResult(id, {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return isNotification ? null : rpcResult(id, {});
    case "tools/list":
      return rpcResult(id, { tools: MCP_TOOLS.map(toolListEntry) });
    case "tools/call": {
      const name = typeof msg.params?.name === "string" ? msg.params.name : "";
      const rawArgs = msg.params?.arguments;
      const args = rawArgs && typeof rawArgs === "object" && !Array.isArray(rawArgs) ? (rawArgs as Record<string, unknown>) : {};
      return rpcResult(id, await callTool(connection, name, args));
    }
    default:
      if (isNotification) return null;
      return rpcError(id, -32601, `Method not found: ${msg.method}`);
  }
}

/** Streamable HTTP ohne Sitzung: jede POST-Anfrage wird direkt als JSON beantwortet. */
export async function handleMcpPost(request: Request): Promise<Response> {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  if (!token) return unauthorized(request, "invalid_request");
  const connection = await resolveMcpAccessToken(token);
  if (!connection) return unauthorized(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(rpcError(null, -32700, "Parse error"), 400);
  }

  if (Array.isArray(body)) {
    const responses = [];
    for (const msg of body.slice(0, 20)) {
      const res = await handleMessage(connection, msg as JsonRpcRequest);
      if (res) responses.push(res);
    }
    return responses.length ? json(responses) : new Response(null, { status: 202, headers: MCP_CORS_HEADERS });
  }
  const res = await handleMessage(connection, body as JsonRpcRequest);
  if (!res) return new Response(null, { status: 202, headers: MCP_CORS_HEADERS });
  return json(res);
}
