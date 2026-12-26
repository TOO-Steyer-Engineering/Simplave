"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import { BrandingHtmlImageToolbar } from "@/components/company/BrandingHtmlImageToolbar";
import { CompanySection } from "@/components/company/CompanyPage";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import {
  SIGNATURE_PLACEHOLDER_KEYS,
  signaturePlaceholderChipLabel,
} from "@/lib/mail/signature-placeholders";
import { renderSignatureHtml, signatureHtmlToText } from "@/lib/mail/signature-render";
import {
  saveMailSignatureTemplate,
  type MailSignatureTemplate,
} from "@/app/(main)/company/branding/signature-actions";

/**
 * Editor der Firmen-Signaturvorlage.
 *
 * Bewusst HTML-Quelltext statt WYSIWYG: Outlook-Desktop rendert mit der
 * Word-Engine, weshalb tabellenbasierte Layouts nötig sind — die ein
 * visueller Editor nicht erzeugt. Gepflegt wird das einmalig von einem Admin.
 */
export function MailSignatureTemplateCard({
  initial,
  hasLogo,
  livePlaceholders,
  livePersonalBlockHtml,
  applyTemplateHtml,
}: {
  initial: MailSignatureTemplate;
  hasLogo?: boolean;
  livePlaceholders?: Record<string, string>;
  livePersonalBlockHtml?: string;
  applyTemplateHtml?: string | null;
}) {
  const t = useT();
  const [templateHtml, setTemplateHtml] = useState(initial.templateHtml);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [showValues, setShowValues] = useState(false);
  const [saving, startSaving] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (applyTemplateHtml) setTemplateHtml(applyTemplateHtml);
  }, [applyTemplateHtml]);

  const placeholders = livePlaceholders ?? initial.placeholders;
  const personalBlockHtml = livePersonalBlockHtml ?? initial.personalBlockHtml;
  const chipPlaceholders: Record<string, string> = useMemo(
    () => ({
      ...placeholders,
      "personal.block": signatureHtmlToText(personalBlockHtml).trim(),
    }),
    [placeholders, personalBlockHtml],
  );

  const livePreviewHtml = useMemo(
    () =>
      renderSignatureHtml({
        templateHtml,
        personalBlockHtml,
        placeholders,
      }),
    [templateHtml, personalBlockHtml, placeholders],
  );

  function handleSave() {
    startSaving(async () => {
      const res = await saveMailSignatureTemplate({ templateHtml, enabled });
      if (res.ok) {
        // Die zurueckgegebene Fassung ist sanitisiert — entferntes Markup wird
        // damit unmittelbar sichtbar.
        setTemplateHtml(res.templateHtml);
        setMessage(t("company.branding.mailSignature.saved"));
        return;
      }
      setMessage(
        res.error === "template_too_long"
          ? t("company.branding.mailSignature.tooLong")
          : res.error_code,
      );
    });
  }

  /** Platzhalter oder Markup an der Cursorposition einfuegen. */
  function insertAtCursor(text: string) {
    const el = textareaRef.current;
    if (!el) {
      setTemplateHtml((prev) => prev + text);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    setTemplateHtml((prev) => prev.slice(0, start) + text + prev.slice(end));
  }

  function insertPlaceholder(key: string) {
    insertAtCursor(`{{${key}}}`);
  }

  const showNoCompanyHint = templateHtml.trim() !== "" && livePreviewHtml.trim() === "";

  return (
    <CompanySection
      title={t("company.branding.mailSignature.title")}
      description={t("company.branding.mailSignature.intro")}
    >
      <label className="mb-4 flex items-center gap-2">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          disabled={saving}
        />
        <span className="text-sm">{t("company.branding.mailSignature.enabled")}</span>
      </label>

      <div className="grid grid-cols-1 items-stretch gap-x-4 gap-y-2 lg:grid-cols-2">
        <label
          htmlFor="mail-signature-template"
          className="block text-sm text-[var(--shell-text-muted)] lg:col-start-1 lg:row-start-1"
        >
          {t("company.branding.mailSignature.templateLabel")}
        </label>
        <div className="lg:col-start-1 lg:row-start-2">
          <BrandingHtmlImageToolbar
            hasLogo={hasLogo ?? initial.hasLogo}
            logoPlaceholder="brand.logoUrl"
            disabled={saving}
            showAvatar
            onInsert={insertAtCursor}
          />
        </div>
        <div className="min-h-[14rem] min-w-0 lg:col-start-1 lg:row-start-3">
          <textarea
            id="mail-signature-template"
            ref={textareaRef}
            value={templateHtml}
            onChange={(e) => setTemplateHtml(e.target.value)}
            disabled={saving}
            spellCheck={false}
            rows={14}
            className="h-full min-h-[14rem] w-full resize-y rounded-lg border border-[color:var(--shell-border-strong)] bg-[var(--shell-card-bg)] p-2 font-mono text-xs"
          />
        </div>

        <p className="text-sm text-[var(--shell-text-muted)] lg:col-start-2 lg:row-start-1">
          {t("company.branding.mailSignature.preview")}
        </p>
        <div
          data-testid="mail-signature-live-preview"
          className="min-h-[14rem] min-w-0 overflow-x-auto rounded-lg border border-[color:var(--shell-border-strong)] bg-[var(--shell-card-bg)] p-3 text-sm lg:col-start-2 lg:row-start-3"
          dangerouslySetInnerHTML={{ __html: livePreviewHtml }}
        />
        {showNoCompanyHint ? (
          <p className="text-sm text-[var(--status-warn-fg)] lg:col-start-2 lg:row-start-4">
            {t("company.branding.mailSignature.noCompanyData")}
          </p>
        ) : null}
      </div>

      <div className="mt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-[var(--shell-text-muted)]">
            {t("company.branding.mailSignature.placeholders")}
          </p>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--shell-text-muted)]">
            <Switch
              size="sm"
              checked={showValues}
              onCheckedChange={setShowValues}
            />
            {t("company.branding.mailSignature.showValues")}
          </label>
        </div>
        <div className="flex flex-wrap gap-1">
          {SIGNATURE_PLACEHOLDER_KEYS.map((key) => {
            const token = `{{${key}}}`;
            const value = chipPlaceholders[key]?.trim() ?? "";
            return (
              <button
                key={key}
                type="button"
                onClick={() => insertPlaceholder(key)}
                disabled={saving}
                title={showValues ? token : value || token}
                className={cn(
                  "rounded-lg border border-[color:var(--shell-border-strong)] px-1.5 py-0.5 text-xs text-[var(--shell-text-secondary)] hover:bg-[var(--shell-hover-bg)]",
                  showValues ? null : "font-mono",
                  showValues && !value ? "opacity-60" : null,
                )}
              >
                {signaturePlaceholderChipLabel(key, chipPlaceholders, showValues)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <Button type="button" size="sm" onClick={handleSave} disabled={saving}>
          {t("company.branding.mailSignature.save")}
        </Button>
        {message ? <span className="text-sm text-[var(--shell-text-secondary)]">{message}</span> : null}
      </div>
    </CompanySection>
  );
}
