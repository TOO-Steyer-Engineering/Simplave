import type { SupabaseClient } from "@supabase/supabase-js";

export type EmployeeShellIdentity = {
  id: string | null;
  firstName: string | null;
  lastName: string | null;
};

/** Mitarbeiter-Identität für Shell/Sidebar (ID plus Vor- und Nachname). */
export async function resolveEmployeeShellIdentity(
  supabase: SupabaseClient,
  userId: string | null
): Promise<EmployeeShellIdentity> {
  if (!userId) return { id: null, firstName: null, lastName: null };
  const { data } = await supabase
    .from("hr_core_employees")
    .select("id, first_name, last_name")
    .eq("user_id", userId)
    .maybeSingle();
  return {
    id: data?.id ?? null,
    firstName: (data?.first_name as string | null | undefined) ?? null,
    lastName: (data?.last_name as string | null | undefined) ?? null,
  };
}

/** Ermittelt die Employee-ID des aktuellen Users (oder null, wenn keiner existiert). */
export async function resolveEmployeeId(
  supabase: SupabaseClient,
  userId: string | null
): Promise<string | null> {
  const identity = await resolveEmployeeShellIdentity(supabase, userId);
  return identity.id;
}

