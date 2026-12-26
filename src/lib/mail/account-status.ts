import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Sende-Bereitschaft des Mail-Moduls fuer den aktuellen Mandanten.
 * Ersetzt die frueheren Checks auf mail_settings.mode / mail_identities.is_default
 * (Legacy-Tabellen wurden durch mail.email_accounts abgeloest).
 *
 * Unabhängig von Use-ACL (RPC `mail.tenant_send_readiness`, SECURITY DEFINER).
 *
 * - mailModeEnabled: mind. ein Konto vorhanden, das nicht deaktiviert ist
 * - hasActiveAccount: mind. ein Konto ist verbunden und aktiv
 */
export async function getMailSendReadiness(supabase: SupabaseClient): Promise<{
  mailModeEnabled: boolean;
  hasActiveAccount: boolean;
}> {
  const { data } = await supabase.schema("mail").rpc("tenant_send_readiness");
  const row = (Array.isArray(data) ? data[0] : data) as
    | { mail_mode_enabled?: boolean; has_active_account?: boolean }
    | null
    | undefined;
  return {
    mailModeEnabled: Boolean(row?.mail_mode_enabled),
    hasActiveAccount: Boolean(row?.has_active_account),
  };
}
