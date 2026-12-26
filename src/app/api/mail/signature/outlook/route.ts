import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { renderSignatureForUser } from "@/lib/mail/signature-data.server";
import { buildOutlookSignatureDocument } from "@/lib/mail/signature-outlook";

export const dynamic = "force-dynamic";

/** Signatur als .htm-Download für den Outlook-Desktop-Client. */
export async function GET() {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;

  const { html } = await renderSignatureForUser(ctx.supabase, ctx.tenantId, ctx.userId);

  const { data } = await ctx.supabase
    .from("hr_core_legal_entities")
    .select("name")
    .eq("tenant_id", ctx.tenantId)
    .eq("is_primary", true)
    .maybeSingle();

  const doc = buildOutlookSignatureDocument({
    signatureHtml: html,
    companyName: (data as { name: string | null } | null)?.name ?? "",
  });

  return new Response(doc.html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-disposition": `attachment; filename="${doc.filename}"`,
      "cache-control": "no-store",
    },
  });
}
