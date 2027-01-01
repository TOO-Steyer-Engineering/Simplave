import "server-only";

import { randomUUID } from "node:crypto";

import { createServiceRoleClient } from "@/lib/database/server";

import { isAllowedRedirectUri } from "./redirect-uri";
import {
  MCP_ACCESS_TOKEN_SECONDS,
  MCP_CODE_SECONDS,
  MCP_REFRESH_TOKEN_SECONDS,
  newOpaqueToken,
  pkceS256,
  secondsFromNow,
  sha256Hex,
} from "./tokens.server";

export type McpClient = { client_id: string; client_name: string | null; redirect_uris: string[] };

export type McpTokenResponse = {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token: string;
  scope: string;
};

export type McpOAuthError = { error: string; error_description?: string };

export const MCP_SCOPE = "simplave";

/** Dynamic Client Registration (RFC 7591), nur öffentliche Clients mit PKCE. */
export async function registerMcpClient(body: unknown): Promise<McpClient | McpOAuthError> {
  const input = (body ?? {}) as { redirect_uris?: unknown; client_name?: unknown };
  const uris = Array.isArray(input.redirect_uris) ? input.redirect_uris.filter((u): u is string => typeof u === "string") : [];
  if (uris.length === 0 || uris.length > 10 || !uris.every(isAllowedRedirectUri)) {
    return { error: "invalid_redirect_uri", error_description: "redirect_uris must be https or http://localhost" };
  }
  const name = typeof input.client_name === "string" ? input.client_name.trim().slice(0, 120) || null : null;
  const client: McpClient = { client_id: `mcp_${randomUUID()}`, client_name: name, redirect_uris: uris };
  const service = await createServiceRoleClient();
  const { error } = await service.from("mcp_oauth_clients").insert(client);
  if (error) return { error: "server_error" };
  return client;
}

export async function loadMcpClient(clientId: string): Promise<McpClient | null> {
  if (!clientId || clientId.length > 100) return null;
  const service = await createServiceRoleClient();
  const { data } = await service
    .from("mcp_oauth_clients")
    .select("client_id, client_name, redirect_uris")
    .eq("client_id", clientId)
    .maybeSingle();
  return (data as McpClient | null) ?? null;
}

export type McpAuthorizeRequest = {
  clientId: string;
  redirectUri: string;
  state: string | null;
  codeChallenge: string;
  scope: string | null;
};

/** Prüft die Parameter der Autorisierungsanfrage. Fehler vor gültigem redirect_uri gehen nicht zurück an den Client. */
export async function validateAuthorizeRequest(
  params: URLSearchParams,
): Promise<{ ok: true; request: McpAuthorizeRequest; client: McpClient } | { ok: false; reason: string }> {
  const clientId = params.get("client_id") ?? "";
  const redirectUri = params.get("redirect_uri") ?? "";
  const client = await loadMcpClient(clientId);
  if (!client) return { ok: false, reason: "unknown_client" };
  if (!client.redirect_uris.includes(redirectUri)) return { ok: false, reason: "redirect_uri_mismatch" };
  if (params.get("response_type") !== "code") return { ok: false, reason: "unsupported_response_type" };
  const codeChallenge = params.get("code_challenge") ?? "";
  if (params.get("code_challenge_method") !== "S256" || !/^[A-Za-z0-9_-]{43,128}$/u.test(codeChallenge)) {
    return { ok: false, reason: "pkce_required" };
  }
  return {
    ok: true,
    client,
    request: {
      clientId,
      redirectUri,
      state: params.get("state"),
      codeChallenge,
      scope: params.get("scope"),
    },
  };
}

export async function issueAuthorizationCode(input: {
  request: McpAuthorizeRequest;
  userId: string;
  aal: "aal1" | "aal2";
}): Promise<string> {
  const code = newOpaqueToken("smc");
  const service = await createServiceRoleClient();
  const { error } = await service.from("mcp_oauth_codes").insert({
    code_hash: sha256Hex(code),
    client_id: input.request.clientId,
    user_id: input.userId,
    redirect_uri: input.request.redirectUri,
    code_challenge: input.request.codeChallenge,
    scope: input.request.scope,
    aal: input.aal,
    expires_at: secondsFromNow(MCP_CODE_SECONDS),
  });
  if (error) throw new Error("mcp_code_insert_failed");
  return code;
}

function newTokenPair() {
  const accessToken = newOpaqueToken("sma");
  const refreshToken = newOpaqueToken("smr");
  return {
    accessToken,
    refreshToken,
    row: {
      access_token_hash: sha256Hex(accessToken),
      access_expires_at: secondsFromNow(MCP_ACCESS_TOKEN_SECONDS),
      refresh_token_hash: sha256Hex(refreshToken),
      refresh_expires_at: secondsFromNow(MCP_REFRESH_TOKEN_SECONDS),
    },
  };
}

function tokenResponse(pair: ReturnType<typeof newTokenPair>): McpTokenResponse {
  return {
    access_token: pair.accessToken,
    token_type: "Bearer",
    expires_in: MCP_ACCESS_TOKEN_SECONDS,
    refresh_token: pair.refreshToken,
    scope: MCP_SCOPE,
  };
}

/** Token-Endpunkt: authorization_code (mit PKCE) und refresh_token (Rotation). */
export async function exchangeMcpToken(form: URLSearchParams): Promise<McpTokenResponse | McpOAuthError> {
  const grantType = form.get("grant_type");
  const clientId = form.get("client_id") ?? "";
  const service = await createServiceRoleClient();

  if (grantType === "authorization_code") {
    const code = form.get("code") ?? "";
    const verifier = form.get("code_verifier") ?? "";
    if (!code || !verifier) return { error: "invalid_request" };
    // Einmalig: used_at wird atomar gesetzt, ein zweiter Versuch findet keine Zeile mehr.
    const { data: row } = await service
      .from("mcp_oauth_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("code_hash", sha256Hex(code))
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .select("client_id, user_id, redirect_uri, code_challenge, aal")
      .maybeSingle();
    if (!row) return { error: "invalid_grant" };
    const r = row as { client_id: string; user_id: string; redirect_uri: string; code_challenge: string; aal: string };
    if (r.client_id !== clientId) return { error: "invalid_grant" };
    if ((form.get("redirect_uri") ?? r.redirect_uri) !== r.redirect_uri) return { error: "invalid_grant" };
    if (pkceS256(verifier) !== r.code_challenge) return { error: "invalid_grant" };

    const client = await loadMcpClient(clientId);
    const pair = newTokenPair();
    const { error } = await service.from("mcp_connections").insert({
      user_id: r.user_id,
      client_id: clientId,
      client_name: client?.client_name ?? null,
      aal: r.aal === "aal2" ? "aal2" : "aal1",
      ...pair.row,
    });
    if (error) return { error: "server_error" };
    return tokenResponse(pair);
  }

  if (grantType === "refresh_token") {
    const refresh = form.get("refresh_token") ?? "";
    if (!refresh) return { error: "invalid_request" };
    const pair = newTokenPair();
    const { data: row } = await service
      .from("mcp_connections")
      .update({ ...pair.row, last_used_at: new Date().toISOString() })
      .eq("refresh_token_hash", sha256Hex(refresh))
      .eq("client_id", clientId)
      .is("revoked_at", null)
      .gt("refresh_expires_at", new Date().toISOString())
      .select("id")
      .maybeSingle();
    if (!row) return { error: "invalid_grant" };
    return tokenResponse(pair);
  }

  return { error: "unsupported_grant_type" };
}

export type McpConnection = { id: string; user_id: string; aal: "aal1" | "aal2"; client_name: string | null };

/** Access-Token einer Anfrage prüfen. */
export async function resolveMcpAccessToken(token: string): Promise<McpConnection | null> {
  if (!token.startsWith("sma_") || token.length > 200) return null;
  const service = await createServiceRoleClient();
  const { data } = await service
    .from("mcp_connections")
    .select("id, user_id, aal, client_name, last_used_at")
    .eq("access_token_hash", sha256Hex(token))
    .is("revoked_at", null)
    .gt("access_expires_at", new Date().toISOString())
    .maybeSingle();
  if (!data) return null;
  const row = data as McpConnection & { last_used_at: string | null };
  // Zuletzt benutzt höchstens minütlich fortschreiben.
  if (!row.last_used_at || Date.now() - Date.parse(row.last_used_at) > 60_000) {
    await service.from("mcp_connections").update({ last_used_at: new Date().toISOString() }).eq("id", row.id);
  }
  return { id: row.id, user_id: row.user_id, aal: row.aal === "aal2" ? "aal2" : "aal1", client_name: row.client_name };
}

/** OAuth-Metadaten (RFC 8414). */
export function authorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/api/mcp/oauth/authorize`,
    token_endpoint: `${origin}/api/mcp/oauth/token`,
    registration_endpoint: `${origin}/api/mcp/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [MCP_SCOPE],
  };
}
