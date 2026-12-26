"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/database/server";
import { canManageMailAccounts } from "@/lib/mail/api-helpers";
import { isMailboxSignatureKind } from "@/lib/mail/mailbox-signature";
import { sanitizeSignatureHtml } from "@/lib/mail/signature-sanitize";
import { getCurrentTenantId } from "@/lib/server/request-context";

const MAX_TEMPLATE_LENGTH = 20_000;

export async function saveMailboxSignature(
  accountId: string,
  html: string | null,
): Promise<{ ok: true } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const tenantId = await getCurrentTenantId();
  if (!user || !tenantId) return { error: "unauthorized" };

  if (!(await canManageMailAccounts(supabase))) {
    return { error: "forbidden" };
  }

  const { data: account } = await supabase
    .schema("mail")
    .from("email_accounts")
    .select("kind, signature_html")
    .eq("id", accountId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!account) return { error: "not_found" };

  if (!isMailboxSignatureKind(account.kind)) {
    return { error: "forbidden" };
  }

  const signatureHtml =
    html === null ? null : sanitizeSignatureHtml(html);

  if (signatureHtml !== null && signatureHtml.length > MAX_TEMPLATE_LENGTH) {
    return { error: "too_long" };
  }

  const { error } = await supabase
    .schema("mail")
    .from("email_accounts")
    .update({ signature_html: signatureHtml })
    .eq("id", accountId)
    .eq("tenant_id", tenantId);

  if (error) return { error: "save_failed" };

  revalidatePath("/dashboard/mail/signature");
  return { ok: true };
}
