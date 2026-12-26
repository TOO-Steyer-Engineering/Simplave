"use server";

import { createClient } from "@/lib/database/server";
import { getCurrentTenantId } from "@/lib/server/request-context";
import {
  loadSignatureContext,
  renderSignatureForUser,
} from "@/lib/mail/signature-data.server";
import { buildSignaturePlaceholders } from "@/lib/mail/signature-placeholders";
import { sanitizeSignatureHtml } from "@/lib/mail/signature-sanitize";

const MAX_BLOCK_LENGTH = 10_000;

export type PersonalSignature = {
  personalBlockHtml: string;
  jobTitle: string;
  department: string;
  phone: string;
  mobile: string;
  /** Werte aus HR — dienen als Platzhaltertext, wenn ein Feld leer bleibt. */
  hrDefaults: { jobTitle: string; department: string; phone: string };
  previewHtml: string;
  previewText: string;
  placeholders: Record<string, string>;
  templateHtml: string;
};

const EMPTY: PersonalSignature = {
  personalBlockHtml: "",
  jobTitle: "",
  department: "",
  phone: "",
  mobile: "",
  hrDefaults: { jobTitle: "", department: "", phone: "" },
  previewHtml: "",
  previewText: "",
  placeholders: {},
  templateHtml: "",
};

export async function loadPersonalSignature(): Promise<PersonalSignature> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const tenantId = await getCurrentTenantId();
  if (!user || !tenantId) return EMPTY;

  const { data } = await supabase
    .schema("mail")
    .from("user_signatures")
    .select("personal_block_html, job_title, department, phone, mobile")
    .eq("tenant_id", tenantId)
    .eq("user_id", user.id)
    .maybeSingle();

  const row = data as {
    personal_block_html: string | null;
    job_title: string | null;
    department: string | null;
    phone: string | null;
    mobile: string | null;
  } | null;

  // Die HR-Werte ohne Korrekturen ermitteln, damit die Felder zeigen koennen,
  // was ohne Eingabe gilt.
  const ctx = await loadSignatureContext(supabase, tenantId, user.id);
  const hrOnly = buildSignaturePlaceholders({ ...ctx, overrides: null });
  const placeholders = buildSignaturePlaceholders(ctx);
  const preview = await renderSignatureForUser(supabase, tenantId, user.id);

  const { data: settings } = await supabase
    .from("tenant_settings")
    .select("mail_signature_template_html")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  return {
    personalBlockHtml: row?.personal_block_html ?? "",
    jobTitle: row?.job_title ?? "",
    department: row?.department ?? "",
    phone: row?.phone ?? "",
    mobile: row?.mobile ?? "",
    hrDefaults: {
      jobTitle: hrOnly["user.jobTitle"],
      department: hrOnly["user.department"],
      phone: hrOnly["user.phone"],
    },
    previewHtml: preview.html,
    previewText: preview.text,
    placeholders,
    templateHtml:
      (settings as { mail_signature_template_html: string | null } | null)
        ?.mail_signature_template_html ?? "",
  };
}

/** Leere Eingabe wird zu NULL — dann gilt wieder der HR-Wert. */
function orNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export async function savePersonalSignature(input: {
  personalBlockHtml: string;
  jobTitle: string;
  department: string;
  phone: string;
  mobile: string;
}): Promise<
  | { ok: true; previewHtml: string; previewText: string }
  | { ok: false; error_code: string; error?: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error_code: "UNAUTHENTICATED" };

  const tenantId = await getCurrentTenantId();
  if (!tenantId) return { ok: false, error_code: "TENANT_NOT_SET" };

  if (input.personalBlockHtml.length > MAX_BLOCK_LENGTH) {
    return { ok: false, error_code: "INVALID_PARAMETERS", error: "block_too_long" };
  }

  const { error } = await supabase
    .schema("mail")
    .from("user_signatures")
    .upsert(
      {
        tenant_id: tenantId,
        user_id: user.id,
        personal_block_html: sanitizeSignatureHtml(input.personalBlockHtml),
        job_title: orNull(input.jobTitle),
        department: orNull(input.department),
        phone: orNull(input.phone),
        mobile: orNull(input.mobile),
      },
      { onConflict: "tenant_id,user_id" },
    );

  if (error) return { ok: false, error_code: "SAVE_FAILED", error: error.message };

  const preview = await renderSignatureForUser(supabase, tenantId, user.id);
  return { ok: true, previewHtml: preview.html, previewText: preview.text };
}
