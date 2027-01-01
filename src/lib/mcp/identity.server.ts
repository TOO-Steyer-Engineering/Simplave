import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";

import { getRuntimeSelfHostedStackConfig, requirePublicDatabaseRuntimeConfig } from "@/lib/database/runtime.server";
import { resolveSelfHostedDirectFetch } from "@/lib/database/self-hosted-fetch.server";
import { signHs256Jwt } from "@/lib/runtime/jwt.server";

/** Kurzlebiges Datenbank-Token je MCP-Anfrage. */
const DELEGATED_JWT_SECONDS = 10 * 60;

export class McpIdentityUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "McpIdentityUnavailableError";
  }
}

/**
 * Baut einen Datenbank-Client, der als die angegebene Person arbeitet, als wäre sie im Browser
 * angemeldet: gleiches JWT-Format wie GoTrue, RLS greift, auth.getUser() liefert die Person.
 * Die Sitzung liegt nur im Speicher dieser Anfrage.
 */
export async function buildDelegatedClient(input: {
  userId: string;
  aal: "aal1" | "aal2";
}): Promise<{ client: SupabaseClient; user: User }> {
  const stack = await getRuntimeSelfHostedStackConfig();
  const secret = stack?.jwtSecret?.trim() || process.env.GOTRUE_JWT_SECRET?.trim() || "";
  if (!secret) throw new McpIdentityUnavailableError("jwt_secret_missing");

  const config = await requirePublicDatabaseRuntimeConfig();
  const serverFetch = (await resolveSelfHostedDirectFetch()) ?? undefined;
  const now = Math.floor(Date.now() / 1000);
  const accessToken = signHs256Jwt(
    {
      role: "authenticated",
      aud: "authenticated",
      sub: input.userId,
      aal: input.aal,
      amr: [{ method: "oauth", timestamp: now }],
      iat: now,
      exp: now + DELEGATED_JWT_SECONDS,
    },
    secret,
  );

  const jar = new Map<string, string>();
  const client = createServerClient(config.url, config.anonKey, {
    global: serverFetch ? { fetch: serverFetch } : undefined,
    auth: { autoRefreshToken: false, persistSession: true, detectSessionInUrl: false },
    cookies: {
      getAll() {
        return [...jar.entries()].map(([name, value]) => ({ name, value }));
      },
      setAll(cookies) {
        for (const { name, value } of cookies) {
          if (value) jar.set(name, value);
          else jar.delete(name);
        }
      },
    },
  });

  // Kein echtes Refresh-Token: die Sitzung endet mit der Anfrage.
  const { data, error } = await client.auth.setSession({ access_token: accessToken, refresh_token: "mcp-none" });
  const user = data.user;
  if (error || !user) throw new McpIdentityUnavailableError(error?.message ?? "user_not_found");
  if (user.banned_until && Date.parse(user.banned_until) > Date.now()) {
    throw new McpIdentityUnavailableError("user_banned");
  }
  return { client: client as unknown as SupabaseClient, user };
}
