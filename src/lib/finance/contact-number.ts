import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

import { resolvePartyNumber } from "@/lib/finance/party-number";

export async function resolveContactNumber(
  supabase: SupabaseClient,
  tenantId?: string | null,
): Promise<string> {
  return resolvePartyNumber(supabase, {
    type: "contact",
    idForFallback: randomUUID(),
    tenantId,
  });
}
