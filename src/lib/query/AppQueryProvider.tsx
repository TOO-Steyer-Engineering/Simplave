"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import type { Persister } from "@tanstack/react-query-persist-client";
import { createAppQueryClient } from "@/lib/query/create-query-client";
import {
  buildQueryPersistStorageKey,
  isPersistableQuery,
} from "@/lib/query/persist-allowlist";
import { QueryScopeProvider } from "@/lib/query/query-scope";

type AppQueryProviderProps = {
  userId: string;
  tenantId: string;
  children: ReactNode;
};

/**
 * App-weiter TanStack-Query-Provider.
 * Persist nur Allowlist (leichte Metadaten/Snippets); Scope pro User+Tenant.
 */
export function AppQueryProvider({ userId, tenantId, children }: AppQueryProviderProps) {
  const [queryClient] = useState(() => createAppQueryClient());
  const [persister, setPersister] = useState<Persister | null>(null);
  const scopeRef = useRef(`${userId}:${tenantId}`);
  const scopedChildren = (
    <QueryScopeProvider value={{ userId, tenantId }}>{children}</QueryScopeProvider>
  );

  useEffect(() => {
    setPersister(
      createSyncStoragePersister({
        storage: window.localStorage,
        key: buildQueryPersistStorageKey(userId || "anon", tenantId || "none"),
      }),
    );
  }, [userId, tenantId]);

  // Scope-Wechsel: Cache leeren. Immer: fremde Persist-Keys entfernen (Logout/anderer User).
  useEffect(() => {
    const next = `${userId}:${tenantId}`;
    if (scopeRef.current !== next) {
      scopeRef.current = next;
      queryClient.clear();
    }

    const prefix = "easyerp.react-query.v1:";
    const keep = buildQueryPersistStorageKey(userId || "anon", tenantId || "none");
    for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      if (key !== keep) window.localStorage.removeItem(key);
    }
  }, [queryClient, userId, tenantId]);

  if (!persister) {
    return <QueryClientProvider client={queryClient}>{scopedChildren}</QueryClientProvider>;
  }

  return (
    <PersistQueryClientProvider
      key={`${userId}:${tenantId}`}
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: 1000 * 60 * 60 * 24,
        dehydrateOptions: {
          shouldDehydrateQuery: (query) =>
            query.state.status === "success" && isPersistableQuery(query),
        },
      }}
    >
      {scopedChildren}
    </PersistQueryClientProvider>
  );
}
