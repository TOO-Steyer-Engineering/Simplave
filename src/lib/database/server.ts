import { cookies } from "next/headers";
import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import {
  getPublicDatabaseRuntimeConfig,
  requirePublicDatabaseRuntimeConfig,
  requireServiceDatabaseRuntimeConfig,
} from "./runtime.server";
import { resolveSelfHostedDirectFetch } from "./self-hosted-fetch.server";
import { getDelegatedClient } from "./delegated-session.server";

async function resolveServerFetch(): Promise<typeof fetch | undefined> {
  return (await resolveSelfHostedDirectFetch()) ?? undefined;
}

async function createCookieClient() {
  const cookieStore = await cookies();
  const config = await requirePublicDatabaseRuntimeConfig();
  const serverFetch = await resolveServerFetch();

  return createServerClient(
    config.url,
    config.anonKey,
    {
      global: serverFetch ? { fetch: serverFetch } : undefined,
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            try {
              cookieStore.set(name, value, options);
            } catch {
              // noop
            }
          });
        },
      },
    }
  );
}

type CookieClient = Awaited<ReturnType<typeof createCookieClient>>;

export const createClient = cache(async function createClient(): Promise<CookieClient> {
  // Anfrage im Namen einer Person ohne Browser-Sitzung (Claude über MCP).
  const delegated = getDelegatedClient();
  if (delegated) return delegated as unknown as CookieClient;
  return createCookieClient();
});

export const createOptionalClient = cache(async function createOptionalClient() {
  const delegated = getDelegatedClient();
  if (delegated) return delegated as unknown as CookieClient;
  const config = await getPublicDatabaseRuntimeConfig();
  if (!config) return null;

  const cookieStore = await cookies();
  const serverFetch = await resolveServerFetch();

  return createServerClient(config.url, config.anonKey, {
    global: serverFetch ? { fetch: serverFetch } : undefined,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          try {
            cookieStore.set(name, value, options);
          } catch {
            // noop
          }
        });
      },
    },
  });
});

export const createServiceRoleClient = cache(async function createServiceRoleClient() {
  const config = await requireServiceDatabaseRuntimeConfig();
  const serverFetch = await resolveServerFetch();

  return createSupabaseClient(config.url, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: serverFetch ? { fetch: serverFetch } : undefined,
  });
});
