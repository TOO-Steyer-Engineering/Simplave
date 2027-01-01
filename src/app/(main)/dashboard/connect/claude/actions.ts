"use server";

import { redirect } from "next/navigation";

import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { issueAuthorizationCode, validateAuthorizeRequest } from "@/lib/mcp/oauth.server";

function backToClient(redirectUri: string, params: Record<string, string | null>): never {
  const url = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, v);
  redirect(url.toString());
}

/** Bestätigung der Verbindung: Code ausstellen und zu Claude zurück. */
export async function decideClaudeConnection(formData: FormData): Promise<void> {
  const query = String(formData.get("query") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const check = await validateAuthorizeRequest(new URLSearchParams(query));
  if (!check.ok) redirect("/dashboard/connect/claude?error=invalid");
  const { request } = check;

  if (decision !== "allow") {
    backToClient(request.redirectUri, { error: "access_denied", state: request.state });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(`/dashboard/connect/claude?${query}`)}`);

  const { data: tenantId } = await supabase.rpc("current_tenant_id");
  const service = await createServiceRoleClient();
  const { data: settings } = await service
    .from("tenant_settings")
    .select("mcp_enabled")
    .eq("tenant_id", String(tenantId ?? ""))
    .maybeSingle();
  if ((settings as { mcp_enabled?: boolean } | null)?.mcp_enabled !== true) {
    redirect(`/dashboard/connect/claude?${query}`);
  }

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const code = await issueAuthorizationCode({
    request,
    userId: user.id,
    aal: aal?.currentLevel === "aal2" ? "aal2" : "aal1",
  });
  backToClient(request.redirectUri, { code, state: request.state });
}
