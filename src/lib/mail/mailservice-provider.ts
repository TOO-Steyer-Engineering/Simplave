import { createServiceRoleClient } from "@/lib/database/server";
import { getRuntimeMailServiceConfig } from "@/lib/database/runtime.server";

import type {
  MailProviderAdapter,
  MailProviderConfigValidation,
  MailProviderResponse,
  MailProviderSendRequest,
  MailProviderType,
} from "./mail-provider-adapter";

/**
 * Bruecke Bestandscode -> neues Mail-Modul: implementiert den alten
 * MailProviderAdapter, legt die Nachricht aber in mail.email_messages an und
 * enqueued mail.jobs — Versand uebernimmt der easyerp-mail-worker ueber das
 * Mandanten-Postfach (statt Resend). "success" bedeutet hier "enqueued";
 * das Ergebnis wird in mail.email_events nachverfolgt.
 *
 * Voraussetzung: ein aktives mail.email_accounts-Konto, dessen email_address
 * der Absenderadresse entspricht (Fallback: erstes aktives Konto des Tenants).
 */
export class MailServiceMailProvider implements MailProviderAdapter {
  readonly type: MailProviderType = "mailservice";

  constructor(private readonly tenantId: string) {}

  async send(request: MailProviderSendRequest): Promise<MailProviderResponse> {
    try {
      const supabase = await createServiceRoleClient();
      const mail = supabase.schema("mail");

      const fromAddress = request.from.replace(/^.*</, "").replace(/>.*$/, "").toLowerCase();
      const { data: accounts } = await mail
        .from("email_accounts")
        .select("id, email_address, status")
        .eq("tenant_id", this.tenantId)
        .eq("status", "active");
      const account =
        (accounts ?? []).find((a) => a.email_address.toLowerCase() === fromAddress) ??
        (accounts ?? [])[0];
      if (!account) {
        return {
          success: false,
          providerMessageId: null,
          providerErrorCode: "config_error",
          providerErrorMessage: "No active mail account for tenant",
          rawResponse: null,
        };
      }

      const { data: message, error: messageError } = await mail
        .from("email_messages")
        .insert({
          tenant_id: this.tenantId,
          account_id: account.id,
          direction: "outbound",
          is_draft: false,
          subject: request.subject,
          from_address: account.email_address,
          body_html: request.bodyHtml,
          body_text: request.bodyText,
          send_status: "queued",
        })
        .select("id")
        .single();
      if (messageError || !message) {
        throw new Error(messageError?.message ?? "insert message failed");
      }

      const recipients = [
        { kind: "to", address: request.to },
        ...(request.replyTo ? [{ kind: "reply_to", address: request.replyTo }] : []),
        ...(request.bcc ? [{ kind: "bcc", address: request.bcc }] : []),
      ];
      const { error: recipientsError } = await mail.from("email_recipients").insert(
        recipients.map((r, i) => ({
          tenant_id: this.tenantId,
          message_id: message.id,
          kind: r.kind,
          address: r.address,
          position: i,
        })),
      );
      if (recipientsError) throw new Error(recipientsError.message);

      const { error: jobError } = await mail.from("jobs").insert({
        tenant_id: this.tenantId,
        account_id: account.id,
        job_type: "message.send",
        payload: { messageId: message.id },
        priority: 10,
      });
      if (jobError) throw new Error(jobError.message);

      return {
        success: true,
        providerMessageId: message.id,
        providerErrorCode: null,
        providerErrorMessage: null,
        rawResponse: { enqueued: true },
      };
    } catch (error) {
      return {
        success: false,
        providerMessageId: null,
        providerErrorCode: "temporary_failure",
        providerErrorMessage: error instanceof Error ? error.message : String(error),
        rawResponse: null,
      };
    }
  }

  validateConfig(): MailProviderConfigValidation {
    const issues: string[] = [];
    if (!this.tenantId) issues.push("tenantId missing");
    return { valid: issues.length === 0, issues };
  }
}

/** Prueft, ob der Mail-Service laeuft (fuer Registry-Entscheidung/Status-UI). */
export async function isMailServiceConfigured(): Promise<boolean> {
  const config = await getRuntimeMailServiceConfig();
  return Boolean(config?.enabled && config.serviceToken);
}
