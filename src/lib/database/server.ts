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

async function resolveServerFetch(): Promise<typeof fetch | undefined> {
  return (await resolveSelfHostedDirectFetch()) ?? undefined;
}

export const createClient = cache(async function createClient() {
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
});

export const createOptionalClient = cache(async function createOptionalClient() {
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
