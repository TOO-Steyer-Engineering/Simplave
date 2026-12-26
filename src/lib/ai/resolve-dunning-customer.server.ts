"use server";

import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import type { PickOption } from "./document-task-types";
import { resolveFinanceCustomerByName } from "./resolvers/entity-resolvers";

export type ResolveDunningCustomerResult =
  | { ok: true; customerId: string; customerName: string }
  | {
      ok: false;
      error: "auth" | "forbidden" | "no_tenant" | "name_required" | "not_found" | "ambiguous";
      options?: PickOption[];
    };

export async function resolveDunningCustomer(
  customerName: string,
): Promise<ResolveDunningCustomerResult> {
  const query = customerName.trim();
  if (!query) return { ok: false, error: "name_required" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };

  if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) {
    return { ok: false, error: "forbidden" };
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const res = await resolveFinanceCustomerByName(supabase, tenantId, query);
  if (res.status === "resolved") {
    return { ok: true, customerId: res.id, customerName: res.label };
  }
  if (res.status === "ambiguous") {
    return { ok: false, error: "ambiguous", options: res.options };
  }
  return { ok: false, error: "not_found" };
}
