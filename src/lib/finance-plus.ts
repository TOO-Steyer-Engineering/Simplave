import { createClient } from "@/lib/database/server";

/**
 * Check if the current tenant has Finance+ add-on enabled
 */
export async function hasFinancePlus(): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("has_finance_plus");

  if (error) {
    console.error("Error checking Finance+ entitlement:", error);
    return false;
  }

  return data === true;
}

/**
 * Finance+ feature keys for conditional rendering
 */
export const FINANCE_PLUS_FEATURES = [
  "tax",
  "custom_fields",
  "email_templates",
  "outbound_messages",
] as const;

export type FinancePlusFeature = (typeof FINANCE_PLUS_FEATURES)[number];

/**
 * Check if a feature path requires Finance+
 */
export function requiresFinancePlus(path: string): boolean {
  const financePlusPaths = [
    "/dashboard/finance/finance-plus-tax",
    "/dashboard/finance/finance-plus-templates",
    "/dashboard/finance/finance-plus-custom-fields",
    "/dashboard/finance/finance-plus-outbound",
  ];

  return financePlusPaths.some((p) => path.startsWith(p));
}

/**
 * Finance role names that have access to finance module
 */
export const FINANCE_ROLES = ["admin", "gf", "office", "finance"] as const;
export type FinanceRole = (typeof FINANCE_ROLES)[number];
