import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Anfrage ohne Browser-Cookies, die trotzdem als eine bestimmte Person laufen soll (Claude über
 * MCP). Der Aufrufer baut einen Client mit dem Token dieser Person und führt seinen Code in
 * runWithDelegatedClient aus; createClient() liefert dann diesen Client statt des Cookie-Clients.
 * Dadurch gelten dieselben Prüfungen und RLS-Regeln wie in der Oberfläche.
 */
const store = new AsyncLocalStorage<SupabaseClient>();

export function runWithDelegatedClient<T>(client: SupabaseClient, fn: () => Promise<T>): Promise<T> {
  return store.run(client, fn);
}

export function getDelegatedClient(): SupabaseClient | undefined {
  return store.getStore();
}
