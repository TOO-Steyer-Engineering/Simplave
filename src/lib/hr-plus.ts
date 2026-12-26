import { createClient } from "@/lib/database/server";

/**
 * Former HR+ add-on features are bundled into core HR (no separate license).
 */
export async function hasHrPlus(): Promise<boolean> {
  return true;
}

/** Alle Module sind frei (Open Source); bleibt als Schnittstelle bestehen. */
export async function hasModule(_moduleKey: string): Promise<boolean> {
  return true;
}

/**
 * Get expiring qualifications for the current user
 */
export type ExpiringQualification = {
  qualification_id: string;
  qualification_name: string;
  category: string;
  expires_at: string;
  days_remaining: number;
  is_safety_relevant: boolean;
};

export async function getMyExpiringQualifications(daysAhead: number = 90): Promise<ExpiringQualification[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_expiring_qualifications", { p_days_ahead: daysAhead });
  
  if (error) {
    console.error("Error fetching expiring qualifications:", error);
    return [];
  }
  
  return (data ?? []) as ExpiringQualification[];
}

/**
 * HR+ feature keys for conditional rendering
 */
export const HR_PLUS_FEATURES = [
  "training",
  "qualifications",
  "onboarding",
  "capabilities",
  "recruiting",
  "tariffs",
  "timetracking", // HR Bulk edit
  "projects",
] as const;

export type HrPlusFeature = (typeof HR_PLUS_FEATURES)[number];

/**
 * Check if a feature path requires HR+
 */
export function requiresHrPlus(path: string): boolean {
  const hrPlusPaths = [
    "/dashboard/hr/hr-plus-training",
    "/dashboard/hr/hr-plus-qualifications",
    "/dashboard/hr/hr-plus-onboarding",
    "/dashboard/hr/hr-plus-capabilities",
    "/dashboard/hr/hr-plus-recruiting",
    "/dashboard/hr/hr-plus-tariffs",
    "/dashboard/hr/hr-plus-timetracking",
    "/dashboard/hr/hr-plus-clothing-inventory",
    "/dashboard/hr/hr-plus-reporting",
  ];
  
  return hrPlusPaths.some(p => path.startsWith(p));
}
