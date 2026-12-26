import "server-only";

import { createServiceRoleClient } from "@/lib/database/server";
import { getRuntimeMailServiceConfig } from "@/lib/database/runtime.server";
import { decryptMailSecret } from "@/lib/mail/crypto";

export type GraphSubscriptionLookup = {
  tenantId: string;
  accountId: string;
  clientState: string;
} | null;

/** Resolves a Graph subscription id to tenant/account and decrypted clientState. */
export async function lookupGraphSubscription(subscriptionId: string): Promise<GraphSubscriptionLookup> {
  const id = subscriptionId.trim();
  if (!id) return null;

  const mailConfig = await getRuntimeMailServiceConfig();
  if (!mailConfig?.credentialsKey) return null;

  const supabase = await createServiceRoleClient();
  const accountSelect =
    "id, tenant_id, graph_subscription_mail_id, graph_subscription_calendar_id, graph_client_state_encrypted";

  const { data: byMailId, error: mailError } = await supabase
    .schema("mail")
    .from("email_accounts")
    .select(accountSelect)
    .eq("graph_subscription_mail_id", id)
    .maybeSingle();

  if (mailError) return null;

  let data = byMailId;
  if (!data) {
    const { data: byCalendarId, error: calendarError } = await supabase
      .schema("mail")
      .from("email_accounts")
      .select(accountSelect)
      .eq("graph_subscription_calendar_id", id)
      .maybeSingle();
    if (calendarError || !byCalendarId) return null;
    data = byCalendarId;
  }
  if (!data.graph_client_state_encrypted) return null;

  const mailId = data.graph_subscription_mail_id as string | null;
  const calendarId = data.graph_subscription_calendar_id as string | null;
  if (mailId !== id && calendarId !== id) return null;

  try {
    const clientState = decryptMailSecret(
      String(data.graph_client_state_encrypted),
      mailConfig.credentialsKey,
    );
    return {
      tenantId: String(data.tenant_id),
      accountId: String(data.id),
      clientState,
    };
  } catch {
    return null;
  }
}
