import "server-only";

import { createClient } from "@/lib/database/server";
import { getEffectiveCompanyContext } from "@/lib/company/effective-context";
import type { CompanyDefaultsResolvable } from "@/lib/company/defaults";
import { listCorrespondentsForTenant } from "@/lib/company/company-bank-correspondent.server";
import { pickCorrespondentForPreview } from "@/lib/company/company-bank-correspondent";
import { buildSignaturePlaceholders } from "@/lib/mail/signature-placeholders";
import { loadSignatureContext } from "@/lib/mail/signature-data.server";
import {
  letterheadSettingsPreviewParts,
  renderFinanceDocumentPreviewHtml,
  type FinancePreviewUser,
} from "@/lib/finance/finance-document-preview";

type Db = Awaited<ReturnType<typeof createClient>>;

export async function companyWithCorrespondent(
  supabase: Db,
  tenantId: string,
  company: CompanyDefaultsResolvable,
  currencyCode: string | null,
): Promise<CompanyDefaultsResolvable> {
  if (!company.bank.id || company.bank.correspondent) return company;
  const rows = await listCorrespondentsForTenant(supabase, tenantId);
  const picked = pickCorrespondentForPreview(
    rows
      .filter((row) => row.bankAccountId === company.bank.id)
      .map((row) => ({
        currencyCode: row.currencyCode,
        bankName: row.bankName,
        swift: row.swift,
        accountNumber: row.accountNumber,
      })),
    currencyCode ?? company.bank.currencyCode,
  );
  if (!picked) return company;
  return { ...company, bank: { ...company.bank, correspondent: picked } };
}

export function correspondentBankLines(
  company: CompanyDefaultsResolvable,
  labels: { title: string; account: string },
): string[] {
  const correspondent = company.bank.correspondent;
  if (!correspondent?.accountNumber?.trim() && !correspondent?.bankName?.trim()) return [];
  if (!correspondent) return [];
  return [
    `${labels.title} (${correspondent.currencyCode})`,
    correspondent.bankName,
    correspondent.swift ? `SWIFT: ${correspondent.swift}` : "",
    correspondent.accountNumber ? `${labels.account}: ${correspondent.accountNumber}` : "",
  ].filter((line) => line.trim().length > 0);
}

export async function loadLetterheadPreviewUser(
  supabase: Db,
  tenantId: string,
  userId: string,
  company: CompanyDefaultsResolvable,
): Promise<FinancePreviewUser> {
  const signature = await loadSignatureContext(supabase, tenantId, userId);
  const contact = buildSignaturePlaceholders(signature);
  const { data: personal } = await supabase
    .schema("mail")
    .from("user_signatures")
    .select("personal_block_html")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  const block = personal as { personal_block_html?: string | null } | null;
  return {
    name: contact["user.name"] ?? "",
    email: contact["user.email"] || company.identity.email || "",
    phone: contact["user.phone"] || company.identity.phone || "",
    jobTitle: contact["user.jobTitle"] ?? "",
    department: contact["user.department"] ?? "",
    personalBlock: block?.personal_block_html?.trim() ?? "",
  };
}

/** Einstellungen: die HTML-Vorlage mit echten Firmen-, Bank- und Kontaktdaten füllen. */
export async function renderLetterheadSettingsPreview(html: string): Promise<string | null> {
  const trimmed = html.trim();
  if (!trimmed || trimmed.length > 256 * 1024) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id as string | undefined;
  if (!tenantId) return null;

  const { data: branding } = await supabase
    .schema("core")
    .from("company_branding")
    .select("bank_account_id")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const bankAccountId = (branding as { bank_account_id?: string | null } | null)?.bank_account_id ?? null;

  const company = await companyWithCorrespondent(
    supabase,
    tenantId,
    await getEffectiveCompanyContext({
      tenantId,
      consumer: "template_render",
      overrideData: bankAccountId ? { bank_account_id: bankAccountId } : undefined,
    }),
    null,
  );
  const previewUser = await loadLetterheadPreviewUser(supabase, tenantId, user.id, company);
  const sample = letterheadSettingsPreviewParts({ company, user: previewUser });

  return renderFinanceDocumentPreviewHtml({
    htmlTemplate: trimmed,
    stationeryPdfUrl: null,
    company,
    document: sample.document,
    customer: sample.customer,
    user: previewUser,
  });
}
