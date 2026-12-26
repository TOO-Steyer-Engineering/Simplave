import "server-only";

import { getDatabaseSelfHostedRoutingConfig } from "@/lib/database/runtime.server";
import { createSelfHostedDirectFetch } from "@/lib/database/self-hosted-fetch";

/**
 * Server-seitige Supabase-Aufrufe laufen bei Self-Hosted direkt gegen PostgREST/GoTrue/Storage,
 * statt über den eigenen Next.js-Reverse-Proxy (Loopback/IPv6/Build-Fehler-resistent).
 */
export { createSelfHostedDirectFetch } from "@/lib/database/self-hosted-fetch";

export async function resolveSelfHostedDirectFetch(): Promise<typeof fetch | null> {
  const routing = await getDatabaseSelfHostedRoutingConfig();
  if (!routing) return null;
  return createSelfHostedDirectFetch(routing);
}
