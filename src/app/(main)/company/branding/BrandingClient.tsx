"use client";
import { Button } from "@/components/ui/button";

import { useState, useEffect, useMemo, useRef } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { mapErrorToMessage } from "@/lib/errors/mapError";
import {
  mergePersistPhase,
  SaveCommitButton,
  useDirtySerialized,
  useSaveFeedback,
} from "@/components/save-state";
import {
  CompanyPageHeader,
  CompanyPageMain,
  CompanySection,
} from "@/components/company/CompanyPage";
import { LetterheadEditorSection } from "@/components/company/LetterheadEditorSection";
import { MailSignatureTemplateCard } from "@/components/company/MailSignatureTemplateCard";
import type { MailSignatureTemplate } from "./signature-actions";
import { CompanyBankSelector } from "@/components/company/CompanyBankSelector";
import type { CompanyBankAccount } from "@/lib/company/company-bank-account-types";
import { brandingLogoPublicPath } from "@/lib/company/branding-public-media";
import {
  DEFAULT_LETTERHEAD_HTML_TEMPLATE,
  isLetterheadMode,
  type LetterheadMode,
} from "@/lib/company/letterhead-types";
import {
  loadBranding,
  saveBrandingLetterhead,
  uploadBrandingAsset,
  getBrandingAssetUrl,
  type CompanyBranding,
} from "./actions";
import type {
  LetterheadDocumentTypeRow,
  LetterheadProfileRow,
} from "@/lib/company/letterhead-profile-types";

function initialLetterheadMode(branding: CompanyBranding | null): LetterheadMode {
  if (branding && isLetterheadMode(branding.letterhead_mode)) {
    return branding.letterhead_mode;
  }
  return "pdf";
}

function initialHtmlTemplate(branding: CompanyBranding | null): string {
  return branding?.letterhead_html_template?.trim() || DEFAULT_LETTERHEAD_HTML_TEMPLATE;
}

export function BrandingClient({
  initialBranding,
  companyBankAccounts,
  initialDocumentTypes,
  initialLetterheadProfiles,
  initialMailSignature,
  tenantId,
}: {
  initialBranding: CompanyBranding | null;
  companyBankAccounts: CompanyBankAccount[];
  initialDocumentTypes: LetterheadDocumentTypeRow[];
  initialLetterheadProfiles: LetterheadProfileRow[];
  initialMailSignature: MailSignatureTemplate;
  tenantId?: string | null;
}) {
  const { t } = useI18n();
  const { showPersistSuccess, showPersistError } = useSaveFeedback();
  const [branding, setBranding] = useState<CompanyBranding | null>(initialBranding);
  const [useLetterheadPdf, setUseLetterheadPdf] = useState(
    initialBranding?.use_letterhead_pdf ?? false,
  );
  const [letterheadMode, setLetterheadMode] = useState<LetterheadMode>(
    initialLetterheadMode(initialBranding),
  );
  const [letterheadHtmlTemplate, setLetterheadHtmlTemplate] = useState(
    initialHtmlTemplate(initialBranding),
  );
  const [bankAccountId, setBankAccountId] = useState<string | null>(
    initialBranding?.bank_account_id ?? null,
  );
  const [footerHtml, setFooterHtml] = useState(initialBranding?.letterhead_footer_html ?? "");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [faviconUrl, setFaviconUrl] = useState<string | null>(null);
  const [letterheadPdfUrl, setLetterheadPdfUrl] = useState<string | null>(null);
  const [letterheadWordUrl, setLetterheadWordUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"logo" | "favicon" | "letterhead_pdf" | "letterhead_word" | null>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setBranding(initialBranding);
    setUseLetterheadPdf(initialBranding?.use_letterhead_pdf ?? false);
    setLetterheadMode(initialLetterheadMode(initialBranding));
    setLetterheadHtmlTemplate(initialHtmlTemplate(initialBranding));
    setBankAccountId(initialBranding?.bank_account_id ?? null);
    setFooterHtml(initialBranding?.letterhead_footer_html ?? "");
  }, [initialBranding]);

  useEffect(() => {
    if (!branding?.logo_file_id) {
      setLogoUrl(null);
      return;
    }
    getBrandingAssetUrl(branding.logo_file_id).then(setLogoUrl);
  }, [branding?.logo_file_id]);

  useEffect(() => {
    if (!branding?.favicon_file_id) {
      setFaviconUrl(null);
      return;
    }
    getBrandingAssetUrl(branding.favicon_file_id).then(setFaviconUrl);
  }, [branding?.favicon_file_id]);

  useEffect(() => {
    if (!branding?.letterhead_pdf_file_id) {
      setLetterheadPdfUrl(null);
      return;
    }
    getBrandingAssetUrl(branding.letterhead_pdf_file_id).then(setLetterheadPdfUrl);
  }, [branding?.letterhead_pdf_file_id]);

  useEffect(() => {
    if (!branding?.letterhead_word_file_id) {
      setLetterheadWordUrl(null);
      return;
    }
    getBrandingAssetUrl(branding.letterhead_word_file_id).then(setLetterheadWordUrl);
  }, [branding?.letterhead_word_file_id]);

  const initialSerialized = useMemo(
    () =>
      JSON.stringify({
        u: initialBranding?.use_letterhead_pdf ?? false,
        b: initialBranding?.bank_account_id ?? null,
        m: initialLetterheadMode(initialBranding),
        h: initialHtmlTemplate(initialBranding),
        f: initialBranding?.letterhead_footer_html ?? "",
      }),
    [initialBranding],
  );
  const currentSerialized = useMemo(
    () =>
      JSON.stringify({
        u: useLetterheadPdf,
        b: bankAccountId,
        m: letterheadMode,
        h: letterheadHtmlTemplate,
        f: footerHtml,
      }),
    [useLetterheadPdf, bankAccountId, letterheadMode, letterheadHtmlTemplate, footerHtml],
  );
  const { phase: basePhase, commitSuccess } = useDirtySerialized(initialSerialized, currentSerialized);
  const buttonPhase = mergePersistPhase(basePhase, saving);

  async function handleSave() {
    setSaving(true);
    const res = await saveBrandingLetterhead({
      use_letterhead_pdf: useLetterheadPdf,
      bank_account_id: bankAccountId,
      letterhead_mode: letterheadMode,
      letterhead_html_template: letterheadMode === "html" ? letterheadHtmlTemplate : undefined,
      letterhead_footer_html: letterheadMode === "html" ? footerHtml : undefined,
    });
    setSaving(false);
    if (res.ok) {
      commitSuccess();
      showPersistSuccess();
      const { branding: next } = await loadBranding();
      if (next) setBranding(next);
    } else {
      showPersistError(mapErrorToMessage(t, { error_code: res.error_code, error_message: res.error }));
    }
  }

  async function handleFaviconUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading("favicon");
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadBrandingAsset("favicon", fd);
    setUploading(null);
    if (res.ok) {
      showPersistSuccess();
      const { branding: next } = await loadBranding();
      if (next) setBranding(next);
    } else {
      showPersistError(mapErrorToMessage(t, { error_code: res.error_code, error_message: res.error }));
    }
    e.target.value = "";
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading("logo");
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadBrandingAsset("logo", fd);
    setUploading(null);
    if (res.ok) {
      showPersistSuccess();
      const { branding: next } = await loadBranding();
      if (next) setBranding(next);
    } else {
      showPersistError(mapErrorToMessage(t, { error_code: res.error_code, error_message: res.error }));
    }
    e.target.value = "";
  }

  async function handleLetterheadPdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading("letterhead_pdf");
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadBrandingAsset("letterhead_pdf", fd);
    setUploading(null);
    if (res.ok) {
      showPersistSuccess();
      setLetterheadMode("pdf");
      const { branding: next } = await loadBranding();
      if (next) setBranding(next);
    } else {
      showPersistError(mapErrorToMessage(t, { error_code: res.error_code, error_message: res.error }));
    }
    e.target.value = "";
  }

  async function handleLetterheadWordUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading("letterhead_word");
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadBrandingAsset("letterhead_word", fd);
    setUploading(null);
    if (res.ok) {
      showPersistSuccess();
      setLetterheadMode("word");
      const { branding: next } = await loadBranding();
      if (next) setBranding(next);
    } else {
      showPersistError(mapErrorToMessage(t, { error_code: res.error_code, error_message: res.error }));
    }
    e.target.value = "";
  }

  return (
    <CompanyPageMain>
      <CompanyPageHeader title={t("nav.branding")} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <CompanySection title={t("company.branding.favicon.title")} description={t("company.branding.favicon.hint")}>
          <div className="flex flex-wrap items-center gap-4">
            {faviconUrl && (
              <img
                src={faviconUrl}
                alt={t("company.branding.favicon.title")}
                className="size-12 rounded-lg border border-[color:var(--shell-border-strong)] object-cover"
              />
            )}
            <input
              ref={faviconInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.ico,.svg,image/png,image/jpeg,image/webp,image/x-icon,image/vnd.microsoft.icon,image/svg+xml"
              onChange={handleFaviconUpload}
              disabled={!!uploading}
              className="hidden"
            />
            <Button
              type="button"
              variant="default"
              size="sm"
              disabled={!!uploading}
              onClick={() => faviconInputRef.current?.click()}
            >
              {uploading === "favicon" ? t("common.loading") : t("common.upload")}
            </Button>
          </div>
        </CompanySection>

        <CompanySection title={t("company.branding.logo.title")} description={t("company.branding.logo.hint")}>
          <div className="flex flex-wrap items-center gap-4">
            {logoUrl && (
              <img
                src={logoUrl}
                alt={t("company.branding.logo.title")}
                className="h-16 w-auto object-contain rounded-lg border border-[color:var(--shell-border-strong)]"
              />
            )}
            <input
              ref={logoInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"
              onChange={handleLogoUpload}
              disabled={!!uploading}
              className="hidden"
            />
            <Button
              type="button"
              variant="default"
              size="sm"
              disabled={!!uploading}
              onClick={() => logoInputRef.current?.click()}
            >
              {uploading === "logo" ? t("common.loading") : t("common.upload")}
            </Button>
          </div>
        </CompanySection>
      </div>

      <CompanySection title={t("company.branding.defaultBankSection")} description={t("company.branding.defaultBankHint")}>
        <CompanyBankSelector
          accounts={companyBankAccounts}
          value={bankAccountId}
          onChange={setBankAccountId}
          disabled={saving}
        />
      </CompanySection>

      <LetterheadEditorSection
        mode={letterheadMode}
        onModeChange={setLetterheadMode}
        useLetterhead={useLetterheadPdf}
        onUseLetterheadChange={setUseLetterheadPdf}
        htmlTemplate={letterheadHtmlTemplate}
        onHtmlTemplateChange={setLetterheadHtmlTemplate}
        pdfUrl={letterheadPdfUrl}
        wordUrl={letterheadWordUrl}
        uploading={uploading === "letterhead_pdf" || uploading === "letterhead_word" ? uploading : null}
        onPdfUpload={handleLetterheadPdfUpload}
        onWordUpload={handleLetterheadWordUpload}
        documentTypes={initialDocumentTypes}
        profiles={initialLetterheadProfiles}
        disabled={saving}
        hasLogo={Boolean(branding?.logo_file_id)}
        logoPublicUrl={
          tenantId && branding?.logo_file_id ? brandingLogoPublicPath(tenantId) : ""
        }
      />

      {letterheadMode === "html" ? (
        <CompanySection
          title={t("company.branding.letterhead.footerTitle")}
          description={t("company.branding.letterhead.footerHint")}
        >
          <textarea
            value={footerHtml}
            rows={6}
            disabled={saving}
            data-letterhead-footer
            placeholder={t("company.branding.letterhead.footerPlaceholder")}
            onChange={(e) => setFooterHtml(e.target.value)}
            className="w-full resize-y rounded-[5px] border border-[var(--input)] bg-transparent px-3 py-2 font-mono text-xs leading-relaxed outline-none focus-visible:outline-2 focus-visible:outline-[var(--theme-brand-primary)]"
          />
        </CompanySection>
      ) : null}

      {/* Eigener Speicher-Button: die Signaturvorlage wird separat persistiert
          und haengt nicht am Dirty-State der uebrigen Branding-Felder. */}
      <MailSignatureTemplateCard
        initial={initialMailSignature}
        hasLogo={Boolean(branding?.logo_file_id)}
      />

      <div className="flex flex-wrap items-center gap-4">
        <SaveCommitButton phase={buttonPhase} type="button" onClick={handleSave} />
      </div>
    </CompanyPageMain>
  );
}
