"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { clearLocaleOverrideAction } from "@/app/(main)/actions/localeOverride";

/**
 * Central logout action:
 * - clears locale override session cookie
 * - signs out from Supabase
 * - redirects to /auth
 */
export async function logoutAction(): Promise<never> {
  await clearLocaleOverrideAction();

  const supabase = await createClient();
  await supabase.auth.signOut();

  redirect("/auth");
}
