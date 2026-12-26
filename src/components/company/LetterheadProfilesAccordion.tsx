"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { BrandingHtmlImageToolbar } from "@/components/company/BrandingHtmlImageToolbar";
import { HtmlCodeEditor, type HtmlCodeEditorHandle } from "@/components/ui/html-code-editor";
import { LetterheadHtmlPreviewDialog } from "@/components/company/LetterheadHtmlPreviewDialog";
import { mapErrorToMessage } from "@/lib/errors/mapError";
import { useSaveFeedback } from "@/components/save-state";
import { useI18n } from "@/i18n/I18nProvider";
import type { LetterheadMode } from "@/lib/company/letterhead-types";
import type {
  LetterheadDocumentTypeRow,
  LetterheadProfileRow,
} from "@/lib/company/letterhead-profile-types";
import {
  getLetterheadProfilePreviewUrl,
  previewLetterheadHtml,
  saveLetterheadProfileHtml,
  uploadLetterheadProfile,
} from "@/app/(main)/company/branding/letterhead-profile-actions";

const FALLBACK_ITEM_ID = "__fallback__";

type Props = {
  format: LetterheadMode;
  documentTypes: LetterheadDocumentTypeRow[];
  profiles: LetterheadProfileRow[];
  disabled?: boolean;
  htmlTemplate?: string;
  onHtmlTemplateChange?: (value: string) => void;
  fallbackFileUrl?: string | null;
  fallbackUploading?: boolean;
  onFallbackUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  hasLogo?: boolean;
  logoPublicUrl?: string;
};

function documentTypeLabel(
  t: (key: string) => string,
  locale: string,
  docType: LetterheadDocumentTypeRow,
): string {
  const i18nKey = `finance.documents.documentType.${docType.code}`;
  const translated = t(i18nKey);
  if (translated !== i18nKey) return translated;
  const lang = locale.split("-")[0] ?? "de";
  return docType.name_i18n[lang] ?? docType.name_i18n.de ?? docType.code;
}

function profileHasOwnTemplate(
  format: LetterheadMode,
  profile: LetterheadProfileRow | undefined,
): boolean {
  if (format === "html") return Boolean(profile?.html_template?.trim());
  return Boolean(profile?.file_id);
}

export function LetterheadProfilesAccordion({
  format,
  documentTypes,
  profiles,
  disabled = false,
  htmlTemplate = "",
  onHtmlTemplateChange,
  fallbackFileUrl = null,
  fallbackUploading = false,
  onFallbackUpload,
  hasLogo = false,
  logoPublicUrl = "",
}: Props) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { showPersistSuccess, showPersistError } = useSaveFeedback();
  const [openItem, setOpenItem] = useState<string[]>([FALLBACK_ITEM_ID]);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [previewUrls, setPreviewUrls] = useState<Record<string, string | null>>({});
  const [htmlDrafts, setHtmlDrafts] = useState<Record<string, string>>({});
  const [htmlSavingId, setHtmlSavingId] = useState<string | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const fallbackInputRef = useRef<HTMLInputElement>(null);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const htmlEditorRefs = useRef<Record<string, HtmlCodeEditorHandle | null>>({});

  const profileMap = useMemo(() => {
    const map = new Map<string, LetterheadProfileRow>();
    for (const profile of profiles) {
      if (profile.source_format === format) {
        map.set(profile.document_type_id, profile);
      }
    }
    return map;
  }, [profiles, format]);

  useEffect(() => {
    if (format === "html") return;
    let cancelled = false;
    async function loadPreviews() {
      const next: Record<string, string | null> = {};
      await Promise.all(
        documentTypes.map(async (docType) => {
          const profile = profileMap.get(docType.id);
          if (profile?.file_id) {
            next[docType.id] = await getLetterheadProfilePreviewUrl(profile.file_id);
          } else {
            next[docType.id] = null;
          }
        }),
      );
      if (!cancelled) setPreviewUrls(next);
    }
    void loadPreviews();
    return () => {
      cancelled = true;
    };
  }, [documentTypes, profileMap, format, profiles]);

  useEffect(() => {
    if (format !== "html") return;
    setHtmlDrafts((current) => {
      const next = { ...current };
      for (const docType of documentTypes) {
        if (!(docType.id in next)) {
          const profile = profileMap.get(docType.id);
          next[docType.id] = profile?.html_template?.trim() ?? "";
        }
      }
      return next;
    });
  }, [documentTypes, profileMap, format]);

  async function handleFileUpload(documentTypeId: string, file: File) {
    setUploadingId(documentTypeId);
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadLetterheadProfile(documentTypeId, format, fd);
    setUploadingId(null);
    if (res.ok) {
      showPersistSuccess();
      router.refresh();
    } else {
      showPersistError(mapErrorToMessage(t, { error_code: res.error_code, error_message: res.error }));
    }
  }

  async function handleSaveDocTypeHtml(documentTypeId: string) {
    const value = htmlDrafts[documentTypeId] ?? "";
    setHtmlSavingId(documentTypeId);
    const res = await saveLetterheadProfileHtml(documentTypeId, value);
    setHtmlSavingId(null);
    if (res.ok) {
      showPersistSuccess();
      router.refresh();
    } else {
      showPersistError(mapErrorToMessage(t, { error_code: res.error_code, error_message: res.error }));
    }
  }

  async function openHtmlPreview(html: string) {
    setPreviewLoading(true);
    try {
      const result = await previewLetterheadHtml(html);
      if (!result.ok) {
        showPersistError(mapErrorToMessage(t, { error_code: result.error_code }));
        return;
      }
      setPreviewHtml(result.html);
    } finally {
      setPreviewLoading(false);
    }
  }

  function renderStatusBadge(hasOwn: boolean) {
    return (
      <Badge variant={hasOwn ? "secondary" : "outline"} className="shrink-0">
        {hasOwn
          ? t("company.branding.letterhead.usesOwnTemplate")
          : t("company.branding.letterhead.usesFallback")}
      </Badge>
    );
  }

  function renderHtmlEditorPanel({
    editorId,
    value,
    onChange,
    onPreview,
    onSave,
    saving,
    editorLabel,
  }: {
    editorId: string;
    value: string;
    onChange: (value: string) => void;
    onPreview: () => void;
    onSave?: () => void;
    saving?: boolean;
    editorLabel: string;
  }) {
    return (
      <div className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">{editorLabel}</p>
          <Button type="button" variant="outline" size="sm" disabled={disabled || previewLoading} onClick={onPreview}>
            <Eye className="size-4" />
            {t("company.branding.letterhead.htmlPreviewOpen")}
          </Button>
        </div>
        <BrandingHtmlImageToolbar
          hasLogo={hasLogo}
          logoPlaceholder="company.branding.logoUrl"
          disabled={disabled || saving}
          onInsert={(html) => htmlEditorRefs.current[editorId]?.insertAtCursor(html)}
        />
        <HtmlCodeEditor
          ref={(el) => {
            htmlEditorRefs.current[editorId] = el;
          }}
          value={value}
          onChange={onChange}
          disabled={disabled || saving}
          minHeight="min(50vh, 320px)"
          aria-label={t("company.branding.letterhead.htmlEditorLabel")}
        />
        {onSave ? (
          <div className="flex justify-end">
            <Button type="button" size="sm" disabled={disabled || saving} onClick={onSave}>
              {saving ? t("common.loading") : t("company.branding.letterhead.saveHtml")}
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  function renderFileUploadPanel({
    fileUrl,
    uploading,
    onUploadClick,
    setInputRef,
    onFileChange,
  }: {
    fileUrl: string | null;
    uploading: boolean;
    onUploadClick: () => void;
    setInputRef: (el: HTMLInputElement | null) => void;
    onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  }) {
    return (
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <input
          ref={setInputRef}
          type="file"
          accept={
            format === "pdf"
              ? ".pdf,application/pdf"
              : ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          }
          onChange={onFileChange}
          disabled={disabled || uploading}
          className="hidden"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || uploading}
          onClick={onUploadClick}
        >
          {uploading ? t("common.loading") : t("common.upload")}
        </Button>
        {fileUrl ? (
          <a
            href={fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-company-primary text-sm hover:underline"
          >
            {t("common.details")}
          </a>
        ) : null}
      </div>
    );
  }

  if (documentTypes.length === 0 && format !== "html") {
    return (
      <p className="text-sm text-muted-foreground">{t("company.branding.letterhead.noDocumentTypes")}</p>
    );
  }

  return (
    <>
      <Accordion
        value={openItem}
        onValueChange={setOpenItem}
        multiple={false}
        className="space-y-1.5"
      >
        <AccordionItem
          value={FALLBACK_ITEM_ID}
          className="ui-section overflow-hidden rounded-lg border border-[color:var(--shell-border-strong)] p-0"
        >
          <AccordionTrigger className="w-full px-4 py-3 hover:no-underline [&>svg]:text-muted-foreground">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 pr-2">
              <div className="min-w-0 flex-1 text-left">
                <p className="text-sm font-medium text-[var(--shell-text-primary)]">
                  {t("company.branding.letterhead.fallbackTitle")}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {t("company.branding.letterhead.fallbackHint")}
                </p>
              </div>
              {format === "html"
                ? renderStatusBadge(Boolean(htmlTemplate.trim()))
                : renderStatusBadge(Boolean(fallbackFileUrl))}
            </div>
          </AccordionTrigger>
          <AccordionContent className="border-t border-[color:var(--shell-border-strong)] px-4 pb-4">
            {format === "html"
              ? renderHtmlEditorPanel({
                  editorId: FALLBACK_ITEM_ID,
                  value: htmlTemplate,
                  onChange: (value) => onHtmlTemplateChange?.(value),
                  onPreview: () => void openHtmlPreview(htmlTemplate),
                  editorLabel: t("company.branding.letterhead.fallbackHint"),
                })
              : renderFileUploadPanel({
                  fileUrl: fallbackFileUrl,
                  uploading: fallbackUploading,
                  onUploadClick: () => fallbackInputRef.current?.click(),
                  setInputRef: (el) => {
                    fallbackInputRef.current = el;
                  },
                  onFileChange: (e) => onFallbackUpload?.(e),
                })}
          </AccordionContent>
        </AccordionItem>

        {documentTypes.map((docType) => {
          const profile = profileMap.get(docType.id);
          const hasOwn = profileHasOwnTemplate(format, profile);
          const label = documentTypeLabel(t, locale, docType);
          const isUploading = uploadingId === docType.id;
          const isSaving = htmlSavingId === docType.id;
          const draftHtml = htmlDrafts[docType.id] ?? profile?.html_template?.trim() ?? "";

          return (
            <AccordionItem
              key={docType.id}
              value={docType.id}
              className="ui-section overflow-hidden rounded-lg border border-[color:var(--shell-border-strong)] p-0"
            >
              <AccordionTrigger className="w-full px-4 py-3 hover:no-underline [&>svg]:text-muted-foreground">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 pr-2">
                  <p className="min-w-0 flex-1 text-left text-sm font-medium text-[var(--shell-text-primary)]">
                    {label}
                  </p>
                  {renderStatusBadge(hasOwn)}
                </div>
              </AccordionTrigger>
              <AccordionContent className="border-t border-[color:var(--shell-border-strong)] px-4 pb-4">
                {format === "html"
                  ? renderHtmlEditorPanel({
                      editorId: docType.id,
                      value: draftHtml,
                      onChange: (value) =>
                        setHtmlDrafts((prev) => ({ ...prev, [docType.id]: value })),
                      onPreview: () => void openHtmlPreview(draftHtml),
                      onSave: () => void handleSaveDocTypeHtml(docType.id),
                      saving: isSaving,
                      editorLabel: t("company.branding.letterhead.htmlEditorLabel"),
                    })
                  : renderFileUploadPanel({
                      fileUrl: previewUrls[docType.id] ?? null,
                      uploading: isUploading,
                      onUploadClick: () => fileInputRefs.current[docType.id]?.click(),
                      setInputRef: (el) => {
                        fileInputRefs.current[docType.id] = el;
                      },
                      onFileChange: (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void handleFileUpload(docType.id, file);
                      },
                    })}
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>

      <LetterheadHtmlPreviewDialog
        open={previewHtml !== null}
        onOpenChange={(open) => !open && setPreviewHtml(null)}
        htmlTemplate={previewHtml ?? ""}
        logoUrl={logoPublicUrl}
      />
    </>
  );
}
