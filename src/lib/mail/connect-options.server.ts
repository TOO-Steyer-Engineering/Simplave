import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { canManageMailAccounts } from "@/lib/mail/api-helpers";
import { loadMailOAuthConfig } from "@/lib/mail/oauth";
import {
  MAIL_CONNECT_OPTIONS,
  type MailConnectOptionId,
} from "@/lib/mail/provider-catalog";

export type MailConnectOptionsSnapshot = {
  optionIds: MailConnectOptionId[];
  /** true = nur OAuth-Kacheln (kein IMAP/EWS) — gilt für Nicht-Admins. */
  oauthOnly: boolean;
  canManageManual: boolean;
};

/**
 * Welche Provider im Dialog „E-Mail-Konto hinzufügen“ erscheinen.
 *
 * - Admin (`canManageManual`): immer der volle Katalog wie im Onboarding
 *   (Microsoft, Google, EWS, IMAP-Presets) — auch wenn OAuth schon konfiguriert ist.
 * - Andere Nutzer: nur bereits konfigurierte OAuth-Anbieter.
 */
export async function resolveMailConnectOptions(
  supabase: SupabaseClient,
): Promise<MailConnectOptionsSnapshot> {
  const canManageManual = await canManageMailAccounts(supabase);

  if (canManageManual) {
    return {
      optionIds: MAIL_CONNECT_OPTIONS.map((option) => option.id),
      oauthOnly: false,
      canManageManual: true,
    };
  }

  const [microsoft, google] = await Promise.all([
    loadMailOAuthConfig("microsoft"),
    loadMailOAuthConfig("google"),
  ]);

  const configuredIds: MailConnectOptionId[] = [];
  if (microsoft?.clientId && microsoft.clientSecret) {
    configuredIds.push("microsoft365_graph");
  }
  if (google?.clientId && google.clientSecret) {
    configuredIds.push("google_gmail");
  }

  return {
    optionIds: configuredIds,
    oauthOnly: true,
    canManageManual: false,
  };
}
