import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { brandingLogoPublicPath, brandingPublicUrl } from "@/lib/company/branding-public-media";
import { resolvePublicAppUrlFromEnv } from "@/lib/server/public-app-url";
import { parseUserAvatarStoragePath, userAvatarPublicPath } from "@/lib/user-avatar/public-avatar";
import {
  buildSignaturePlaceholders,
  mapSignatureCompany,
  mapSignatureOverrides,
  type SignatureCompanySource,
  type SignatureContext,
  type SignatureHqSource,
  type SignatureOverridesRow,
} from "./signature-placeholders";

const LEGAL_ENTITY_SELECT =
  "name, legal_form_code, legal_form_other, country, address_street, address_zip, address_city, address_country, commercial_register, registration_no, vat_id, business_id" as const;

/** Primaerer Rechtstraeger; bei fehlendem Flag der einzige aktive Datensatz. */
async function loadPrimaryLegalEntityForSignature(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<SignatureCompanySource | null> {
  const { data: primary } = await supabase
    .from("hr_core_legal_entities")
    .select(LEGAL_ENTITY_SELECT)
    .eq("tenant_id", tenantId)
    .eq("is_primary", true)
    .maybeSingle();

  if (primary) return primary as SignatureCompanySource;

  const { data: entities } = await supabase
    .from("hr_core_legal_entities")
    .select(LEGAL_ENTITY_SELECT)
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .order("created_at")
    .limit(2);

  if (entities?.length === 1) return entities[0] as SignatureCompanySource;
  return null;
}
import {
  applyMailboxIdentity,
  mailboxSignatureDisplayName,
  mailboxSignatureEditTarget,
  mailboxSignatureRenderMode,
  resolveMailboxSignatureSource,
  type MailboxSignatureAccountRow,
  type MailboxSignatureDirectoryItem,
} from "./mailbox-signature";
import { matchPersonalMailboxOwner } from "./account-access";
import { loadMailOwnerMatchCandidates } from "./account-access.server";
import { loadMailAccounts } from "./queries";
import { renderSignatureHtml, signatureHtmlToText } from "./signature-render";

/**
 * Lädt alle Quellen der Signatur über den RLS-Session-Client.
 *
 * Jede Abfrage ist einzeln fehlertolerant: fehlt der HR-Datensatz oder der
 * Rechtsträger, bleibt das jeweilige Feld leer und die zugehörige Zeile
 * verschwindet beim Rendern. Die Signatur darf niemals den Composer blockieren.
 */
export async function loadSignatureContext(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
): Promise<SignatureContext> {
  const [profileRes, employeeRes, overridesRes, companyRes, hqRes, brandRes, tenantRes, settingsRes] =
    await Promise.all([
      supabase.from("profiles").select("display_name, email, avatar_url").eq("id", userId).maybeSingle(),
      supabase
        .from("hr_core_employees")
        .select("first_name, last_name, job_title, phone, department_id")
        .eq("tenant_id", tenantId)
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .schema("mail")
        .from("user_signatures")
        .select("job_title, department, phone, mobile")
        .eq("tenant_id", tenantId)
        .eq("user_id", userId)
        .maybeSingle(),
      loadPrimaryLegalEntityForSignature(supabase, tenantId),
      supabase
        .from("locations")
        .select("country, postal_code, city, street")
        .eq("tenant_id", tenantId)
        .eq("type", "hq")
        .maybeSingle(),
      supabase
        .schema("core")
        .from("company_branding")
        .select("logo_file_id, primary_color")
        .eq("tenant_id", tenantId)
        .maybeSingle(),
      supabase.from("tenants").select("name").eq("id", tenantId).maybeSingle(),
      supabase.from("tenant_settings").select("legal_name").eq("tenant_id", tenantId).maybeSingle(),
    ]);

  const employee = employeeRes.data as {
    first_name: string | null;
    last_name: string | null;
    job_title: string | null;
    phone: string | null;
    department_id: string | null;
  } | null;

  let departmentName: string | null = null;
  if (employee?.department_id) {
    const { data } = await supabase
      .from("departments")
      .select("name")
      .eq("id", employee.department_id)
      .maybeSingle();
    departmentName = (data as { name: string | null } | null)?.name ?? null;
  }

  const profile = profileRes.data as {
    display_name: string | null;
    email: string | null;
    avatar_url: string | null;
  } | null;
  // Explizit abbilden statt casten: job_title != jobTitle.
  const overrides = mapSignatureOverrides(overridesRes.data as SignatureOverridesRow | null);
  const company = companyRes;
  const hq = hqRes.data as SignatureHqSource;
  const brand = brandRes.data as { logo_file_id: string | null; primary_color: string | null } | null;
  const origin = resolvePublicAppUrlFromEnv();
  const logoUrl = brand?.logo_file_id
    ? brandingPublicUrl(origin, brandingLogoPublicPath(tenantId))
    : "";
  const avatarUrl =
    profile?.avatar_url && parseUserAvatarStoragePath(profile.avatar_url, userId)
      ? brandingPublicUrl(origin, userAvatarPublicPath(userId))
      : "";

  return {
    profile: {
      displayName: profile?.display_name ?? null,
      email: profile?.email ?? null,
      avatarUrl: avatarUrl || null,
    },
    employee: employee
      ? {
          firstName: employee.first_name,
          lastName: employee.last_name,
          jobTitle: employee.job_title,
          phone: employee.phone,
        }
      : null,
    departmentName,
    overrides: overrides ?? null,
    company: mapSignatureCompany(company, hq, {
      companyName: (tenantRes.data as { name: string | null } | null)?.name ?? null,
      legalName: (settingsRes.data as { legal_name: string | null } | null)?.legal_name ?? null,
    }),
    brand: { logoUrl: logoUrl || null, primaryColor: brand?.primary_color ?? null },
  };
}

export async function renderSignatureForUser(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
): Promise<{ html: string; text: string; enabled: boolean }> {
  const { data: settings } = await supabase
    .from("tenant_settings")
    .select("mail_signature_template_html, mail_signature_enabled")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  const row = settings as {
    mail_signature_template_html: string | null;
    mail_signature_enabled: boolean | null;
  } | null;

  const enabled = row?.mail_signature_enabled !== false;
  if (!enabled) return { html: "", text: "", enabled: false };

  const { data: personal } = await supabase
    .schema("mail")
    .from("user_signatures")
    .select("personal_block_html")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();

  const ctx = await loadSignatureContext(supabase, tenantId, userId);
  const html = renderSignatureHtml({
    templateHtml: row?.mail_signature_template_html ?? null,
    personalBlockHtml:
      (personal as { personal_block_html: string | null } | null)?.personal_block_html ?? null,
    placeholders: buildSignaturePlaceholders(ctx),
  });

  return { html, text: signatureHtmlToText(html), enabled: true };
}

async function matchOwnerForPersonalAccount(
  supabase: SupabaseClient,
  tenantId: string,
  account: MailboxSignatureAccountRow,
): Promise<string | null> {
  if (account.kind !== "personal") return null;
  const candidates = await loadMailOwnerMatchCandidates(supabase, tenantId);
  return matchPersonalMailboxOwner({
    accountEmail: account.email_address,
    accountDisplayName: account.display_name,
    candidates,
  });
}

export async function renderSignatureForAccount(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  account: MailboxSignatureAccountRow,
  matchedOwnerId?: string | null,
): Promise<{ html: string; text: string; enabled: boolean }> {
  const { data: settings } = await supabase
    .from("tenant_settings")
    .select("mail_signature_template_html, mail_signature_enabled")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  const row = settings as {
    mail_signature_template_html: string | null;
    mail_signature_enabled: boolean | null;
  } | null;

  const enabled = row?.mail_signature_enabled !== false;
  if (!enabled) return { html: "", text: "", enabled: false };

  const companyTemplateHtml = row?.mail_signature_template_html ?? null;
  const ownerId =
    matchedOwnerId !== undefined
      ? matchedOwnerId
      : await matchOwnerForPersonalAccount(supabase, tenantId, account);
  const renderMode = mailboxSignatureRenderMode({
    kind: account.kind,
    matchedOwnerId: ownerId,
  });

  if (renderMode.mode === "user") {
    return renderSignatureForUser(supabase, tenantId, renderMode.userId);
  }

  const source = resolveMailboxSignatureSource({
    kind: account.kind,
    signatureHtml: account.signature_html,
    companyTemplateHtml,
  });
  const templateHtml = source.mode === "mailbox" ? source.templateHtml : companyTemplateHtml;
  const contentHtml = source.mode === "mailbox" ? source.contentHtml : null;

  const ctx = await loadSignatureContext(supabase, tenantId, userId);
  const mailboxCtx = applyMailboxIdentity(ctx, account);
  const html = renderSignatureHtml({
    templateHtml,
    personalBlockHtml: contentHtml,
    placeholders: buildSignaturePlaceholders(mailboxCtx),
  });

  return { html, text: signatureHtmlToText(html), enabled: true };
}

export async function loadMailboxSignatureDirectory(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  canManage: boolean,
): Promise<MailboxSignatureDirectoryItem[]> {
  const accounts = await loadMailAccounts(supabase, {
    purpose: canManage ? "manage" : "use",
    userId,
  });

  if (accounts.length === 0) return [];

  const accountIds = accounts.map((account) => account.id);
  const { data: signatureRows, error } = await supabase
    .schema("mail")
    .from("email_accounts")
    .select("id, signature_html")
    .in("id", accountIds);
  if (error) throw new Error(error.message);

  const signatureMap = new Map(
    ((signatureRows as Array<{ id: string; signature_html: string | null }>) ?? []).map(
      (row) => [row.id, row.signature_html],
    ),
  );

  const { data: settings } = await supabase
    .from("tenant_settings")
    .select("mail_signature_template_html")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  const companyTemplateHtml =
    (settings as { mail_signature_template_html: string | null } | null)?.mail_signature_template_html ??
    null;

  const userCtx = await loadSignatureContext(supabase, tenantId, userId);
  const candidates = await loadMailOwnerMatchCandidates(supabase, tenantId);

  const items: MailboxSignatureDirectoryItem[] = [];

  for (const account of accounts) {
    const accountRow: MailboxSignatureAccountRow = {
      id: account.id,
      kind: account.kind,
      display_name: account.display_name,
      email_address: account.email_address,
      signature_html: signatureMap.get(account.id) ?? null,
      created_by: account.created_by ?? null,
      use_role: account.use_role ?? null,
    };

    const matchedOwnerId =
      accountRow.kind === "personal"
        ? matchPersonalMailboxOwner({
            accountEmail: accountRow.email_address,
            accountDisplayName: accountRow.display_name,
            candidates,
          })
        : null;
    const source = resolveMailboxSignatureSource({
      kind: accountRow.kind,
      signatureHtml: accountRow.signature_html,
      companyTemplateHtml,
    });
    const renderMode = mailboxSignatureRenderMode({
      kind: accountRow.kind,
      matchedOwnerId,
    });

    const rendered = await renderSignatureForAccount(
      supabase,
      tenantId,
      userId,
      accountRow,
      matchedOwnerId,
    );
    const editTarget = mailboxSignatureEditTarget(accountRow, userId, canManage);
    const hasOverride = source.mode === "mailbox" ? source.hasOverride : false;
    const overrideHtml =
      editTarget === "sheet" ? (accountRow.signature_html ?? "") : null;

    const ctxForPlaceholders =
      renderMode.mode === "user"
        ? renderMode.userId === userId
          ? userCtx
          : await loadSignatureContext(supabase, tenantId, renderMode.userId)
        : applyMailboxIdentity(userCtx, accountRow);

    items.push({
      accountId: account.id,
      kind: account.kind,
      displayName: mailboxSignatureDisplayName(accountRow),
      emailAddress: account.email_address,
      previewHtml: rendered.html,
      hasOverride,
      canEdit: editTarget !== null,
      editTarget,
      templateHtml: companyTemplateHtml,
      overrideHtml,
      placeholders: buildSignaturePlaceholders(ctxForPlaceholders),
    });
  }

  return items;
}
