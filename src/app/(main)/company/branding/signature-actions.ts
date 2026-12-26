"use server";

import { createClient } from "@/lib/database/server";
import { getCurrentTenantId } from "@/lib/server/request-context";
import {
  loadSignatureContext,
  renderSignatureForUser,
} from "@/lib/mail/signature-data.server";
import { buildSignaturePlaceholders } from "@/lib/mail/signature-placeholders";
import { renderSignatureHtml } from "@/lib/mail/signature-render";
import { sanitizeSignatureHtml } from "@/lib/mail/signature-sanitize";
import { hasPermission } from "@/lib/permissions/requirePermission";
import { hasPlusAdmin } from "@/lib/plus/adminGate";

const MAX_TEMPLATE_LENGTH = 20_000;

export type MailSignatureTemplate = {
  templateHtml: string;
  enabled: boolean;
  /** Vorschau mit den ECHTEN Werten des angemeldeten Benutzers. */
  previewHtml: string;
  hasLogo: boolean;
  placeholders: Record<string, string>;
  personalBlockHtml: string;
};

/** Firmenvorlage: Admin (`mail.manage`) oder Plus-Admin. Persönliche Felder bleiben für alle. */
export async function canEditMailSignatureTemplate(): Promise<boolean> {
  const supabase = await createClient();
  return (
    (await hasPermission(supabase, "mail.manage")) ||
    (await hasPlusAdmin().catch(() => false))
  );
}

export async function loadMailSignatureTemplate(): Promise<MailSignatureTemplate> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const tenantId = await getCurrentTenantId();
  if (!user || !tenantId) {
    return {
      templateHtml: "",
      enabled: true,
      previewHtml: "",
      hasLogo: false,
      placeholders: {},
      personalBlockHtml: "",
    };
  }

  const [{ data }, brandingRes, personalRes, ctx] = await Promise.all([
    supabase
      .from("tenant_settings")
      .select("mail_signature_template_html, mail_signature_enabled")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    supabase
      .schema("core")
      .from("company_branding")
      .select("logo_file_id")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    supabase
      .schema("mail")
      .from("user_signatures")
      .select("personal_block_html")
      .eq("tenant_id", tenantId)
      .eq("user_id", user.id)
      .maybeSingle(),
    loadSignatureContext(supabase, tenantId, user.id),
  ]);

  const row = data as {
    mail_signature_template_html: string | null;
    mail_signature_enabled: boolean | null;
  } | null;
  const branding = brandingRes.data as { logo_file_id: string | null } | null;
  const personalBlockHtml =
    (personalRes.data as { personal_block_html: string | null } | null)?.personal_block_html ?? "";
  const placeholders = buildSignaturePlaceholders(ctx);
  const templateHtml = row?.mail_signature_template_html ?? "";

  return {
    templateHtml,
    enabled: row?.mail_signature_enabled !== false,
    previewHtml: renderSignatureHtml({
      templateHtml,
      personalBlockHtml,
      placeholders,
    }),
    hasLogo: Boolean(branding?.logo_file_id),
    placeholders,
    personalBlockHtml,
  };
}

/**
 * Speichert und liefert die *sanitisierte* Fassung samt neuer Vorschau zurück.
 * So aktualisiert der Editor sich selbst, ohne die ganze Seite neu zu laden —
 * und ohne `useRouter`, das die Karte an einen gemounteten App-Router binden
 * würde.
 */
export async function saveMailSignatureTemplate(input: {
  templateHtml: string;
  enabled: boolean;
}): Promise<
  | { ok: true; templateHtml: string; previewHtml: string }
  | { ok: false; error_code: string; error?: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error_code: "UNAUTHENTICATED" };

  if (!(await canEditMailSignatureTemplate())) {
    return { ok: false, error_code: "FORBIDDEN" };
  }

  const tenantId = await getCurrentTenantId();
  if (!tenantId) return { ok: false, error_code: "TENANT_NOT_SET" };

  if (input.templateHtml.length > MAX_TEMPLATE_LENGTH) {
    return { ok: false, error_code: "INVALID_PARAMETERS", error: "template_too_long" };
  }

  // Beim Speichern sanitisieren; beim Rendern erneut (Altbestand).
  const sanitized = sanitizeSignatureHtml(input.templateHtml);

  const { error } = await supabase
    .from("tenant_settings")
    .update({
      mail_signature_template_html: sanitized,
      mail_signature_enabled: input.enabled,
    })
    .eq("tenant_id", tenantId);

  if (error) return { ok: false, error_code: "SAVE_FAILED", error: error.message };

  const preview = await renderSignatureForUser(supabase, tenantId, user.id);
  return { ok: true, templateHtml: sanitized, previewHtml: preview.html };
}
