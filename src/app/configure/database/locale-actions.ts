"use server";

import { setLocaleOverrideAction } from "@/app/(main)/actions/localeOverride";
import { setRuntimeDefaultLocale } from "@/lib/database/runtime.server";

/**
 * Persists the chosen locale both as a session override cookie and as the
 * runtime config default. The runtime default is read by `getEffectiveLocale`
 * whenever no cookie override and no tenant default is available, so this is
 * the right place to "remember" the language until the database is
 * configured and a tenant default can be written.
 */
export async function setConfigureLocaleAction(nextLocale: string): Promise<void> {
  await Promise.all([
    setLocaleOverrideAction(nextLocale),
    setRuntimeDefaultLocale(nextLocale),
  ]);
}
