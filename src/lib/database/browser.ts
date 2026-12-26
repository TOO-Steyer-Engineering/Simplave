import { createBrowserClient } from "@supabase/ssr";
import {
  MissingDatabaseConfigError,
  resolveBrowserDatabaseApiUrl,
  resolveDatabaseAuthCookieName,
  RUNTIME_PUBLIC_CONFIG_WINDOW_KEY,
  type PublicDatabaseConfig,
} from "./config";

declare global {
  interface Window {
    __easyErpRuntimeConfig?: {
      database?: PublicDatabaseConfig | null;
      /** @deprecated Legacy-Key — nur für ältere Seiten-Ladungen */
      supabase?: PublicDatabaseConfig | null;
    };
  }
}

function getWindowConfig() {
  if (typeof window === "undefined") {
    throw new Error("Database browser client can only be created in the browser.");
  }

  const runtime = window[RUNTIME_PUBLIC_CONFIG_WINDOW_KEY];
  return runtime?.database ?? runtime?.supabase ?? null;
}

export function createClient() {
  const config = getWindowConfig();
  const urlRaw = config?.url?.trim() ?? "";
  const anonKey = config?.anonKey?.trim() ?? "";
  if (!urlRaw || !anonKey) {
    throw new MissingDatabaseConfigError(
      "Database API URL and anon key are not configured yet.",
    );
  }

  const url = resolveBrowserDatabaseApiUrl(urlRaw);
  // Cookie-Name aus der Config-URL ableiten (nicht aus dem same-origin-aufgelösten `url`),
  // damit er mit dem serverseitig gesetzten Auth-Cookie übereinstimmt (localhost ≠ 127.0.0.1).
  return createBrowserClient(url, anonKey, {
    cookieOptions: { name: resolveDatabaseAuthCookieName(urlRaw) },
  });
}

export function hasBrowserDatabaseConfig() {
  const config = getWindowConfig();
  return Boolean(config?.url?.trim() && config?.anonKey?.trim());
}

/** @deprecated Use hasBrowserDatabaseConfig */
export const hasBrowserSupabaseConfig = hasBrowserDatabaseConfig;
