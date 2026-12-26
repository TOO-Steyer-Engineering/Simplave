"use client";

import { CompanySection } from "@/components/company/CompanyPage";
import { LetterheadProfilesAccordion } from "@/components/company/LetterheadProfilesAccordion";
import {
  DocumentTemplatePlaceholderHints,
  DocumentTemplatePlaceholderList,
} from "@/components/templates/DocumentTemplatePlaceholderHints";
import { LETTERHEAD_HTML_VARIABLE_GROUPS } from "@/lib/templates/document-template-placeholders";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { LetterheadMode } from "@/lib/company/letterhead-types";
import type {
  LetterheadDocumentTypeRow,
  LetterheadProfileRow,
} from "@/lib/company/letterhead-profile-types";
import { useT } from "@/i18n/useT";

type LetterheadEditorSectionProps = {
  mode: LetterheadMode;
  onModeChange: (mode: LetterheadMode) => void;
  useLetterhead: boolean;
  onUseLetterheadChange: (value: boolean) => void;
  htmlTemplate: string;
  onHtmlTemplateChange: (value: string) => void;
  pdfUrl: string | null;
  wordUrl: string | null;
  uploading: "letterhead_pdf" | "letterhead_word" | "global" | null;
  onPdfUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onWordUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  documentTypes: LetterheadDocumentTypeRow[];
  profiles: LetterheadProfileRow[];
  disabled?: boolean;
  hasLogo?: boolean;
  logoPublicUrl?: string;
};

export function LetterheadEditorSection({
  mode,
  onModeChange,
  useLetterhead,
  onUseLetterheadChange,
  htmlTemplate,
  onHtmlTemplateChange,
  pdfUrl,
  wordUrl,
  uploading,
  onPdfUpload,
  onWordUpload,
  documentTypes,
  profiles,
  disabled = false,
  hasLogo = false,
  logoPublicUrl = "",
}: LetterheadEditorSectionProps) {
  const t = useT();

  return (
    <CompanySection
      title={
        <div className="flex items-center justify-between gap-2">
          <span>{t("company.branding.letterhead.title")}</span>
          <DocumentTemplatePlaceholderHints />
        </div>
      }
      description={t("company.branding.letterhead.hint")}
    >
      <Tabs
        value={mode}
        onValueChange={(value) => onModeChange(value as LetterheadMode)}
        className="gap-4"
      >
        <TabsList className="h-8">
          <TabsTrigger value="pdf">{t("company.branding.letterhead.modePdf")}</TabsTrigger>
          <TabsTrigger value="word">{t("company.branding.letterhead.modeWord")}</TabsTrigger>
          <TabsTrigger value="html">{t("company.branding.letterhead.modeHtml")}</TabsTrigger>
        </TabsList>

        <TabsContent value="pdf" className="mt-0 space-y-4">
          <p className="text-sm text-[var(--shell-text-muted)]">
            {t("company.branding.letterhead.pdfHint")}
          </p>
          <LetterheadProfilesAccordion
            format="pdf"
            documentTypes={documentTypes}
            profiles={profiles}
            disabled={disabled}
            fallbackFileUrl={pdfUrl}
            fallbackUploading={uploading === "letterhead_pdf"}
            onFallbackUpload={onPdfUpload}
          />
        </TabsContent>

        <TabsContent value="word" className="mt-0 space-y-4">
          <p className="text-sm text-[var(--shell-text-muted)]">
            {t("company.branding.letterhead.wordHint")}
          </p>
          <LetterheadProfilesAccordion
            format="word"
            documentTypes={documentTypes}
            profiles={profiles}
            disabled={disabled}
            fallbackFileUrl={wordUrl}
            fallbackUploading={uploading === "letterhead_word"}
            onFallbackUpload={onWordUpload}
          />
        </TabsContent>

        <TabsContent value="html" className="mt-0 space-y-4">
          <p className="text-sm text-[var(--shell-text-muted)]">
            {t("company.branding.letterhead.htmlHint")}
          </p>
          <DocumentTemplatePlaceholderList groups={LETTERHEAD_HTML_VARIABLE_GROUPS} />
          <LetterheadProfilesAccordion
            format="html"
            documentTypes={documentTypes}
            profiles={profiles}
            disabled={disabled}
            htmlTemplate={htmlTemplate}
            onHtmlTemplateChange={onHtmlTemplateChange}
            hasLogo={hasLogo}
            logoPublicUrl={logoPublicUrl}
          />
        </TabsContent>
      </Tabs>

      <label className="mt-4 flex items-center gap-2">
        <input
          type="checkbox"
          checked={useLetterhead}
          onChange={(e) => onUseLetterheadChange(e.target.checked)}
          disabled={disabled}
        />
        <span className="text-sm">{t("company.branding.letterhead.useToggle")}</span>
      </label>
    </CompanySection>
  );
}
