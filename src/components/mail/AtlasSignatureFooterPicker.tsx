"use client";

import { useState } from "react";
import { Scale } from "lucide-react";

import { AtlasSignatureSuggestBar } from "@/components/mail/AtlasSignatureSuggestBar";
import { useLocale, useT } from "@/i18n/useT";
import {
  ATLAS_SIGNATURE_FOOTER_IDS,
  buildAtlasSignatureFooters,
  resolveSignatureCountryName,
  signatureLegalName,
  type AtlasSignatureFooter,
  type AtlasSignatureFooterCopy,
  type AtlasSignatureFooterId,
} from "@/lib/mail/atlas-signature-footers";
import type { AtlasSignatureSuggestVariant } from "@/lib/mail/atlas-signature-suggest";
import { renderSignatureHtml } from "@/lib/mail/signature-render";
import { cn } from "@/lib/utils";

function applyFooterVariants(
  variants: AtlasSignatureSuggestVariant[],
  fallback: AtlasSignatureFooter[],
): AtlasSignatureFooter[] {
  return ATLAS_SIGNATURE_FOOTER_IDS.map((id, index) => {
    const base = fallback.find((item) => item.id === id) ?? fallback[index];
    const variant = variants.find((item) => item.id === id) ?? variants[index];
    if (!base) {
      return {
        id,
        labelKey: `settings.mailSignature.atlasFooters.${id}`,
        templateHtml: variant?.html ?? "",
        ...(variant?.label ? { label: variant.label } : {}),
      };
    }
    if (!variant?.html) return base;
    return {
      ...base,
      templateHtml: variant.html,
      ...(variant.label ? { label: variant.label } : {}),
    };
  });
}

export function AtlasSignatureFooterPicker({
  placeholders,
  selectedId,
  onPick,
}: {
  placeholders: Record<string, string>;
  selectedId: AtlasSignatureFooterId | null;
  onPick: (id: AtlasSignatureFooterId, footerHtml: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const fields = signatureLegalName(placeholders);
  const country = resolveSignatureCountryName(fields.countryCode, locale);
  const copy: AtlasSignatureFooterCopy = {
    legalTitle: t("settings.mailSignature.atlasFooters.legalTitle"),
    confidentialityTitle: t("settings.mailSignature.atlasFooters.confidentialityTitle"),
    confidentialityBody: t("settings.mailSignature.atlasFooters.confidentialityBody"),
    legalLead: fields.name
      ? t("settings.mailSignature.atlasFooters.legalLead", {
          name: fields.name,
          legalName: fields.legalName,
        })
      : "",
    legalCountry: country
      ? t("settings.mailSignature.atlasFooters.legalCountry", { country })
      : "",
    legalBin: fields.businessId
      ? t("settings.mailSignature.atlasFooters.legalBin", { businessId: fields.businessId })
      : "",
    legalClose: t("settings.mailSignature.atlasFooters.legalClose"),
  };
  const defaults = buildAtlasSignatureFooters(copy);
  const [atlasFooters, setAtlasFooters] = useState<AtlasSignatureFooter[] | null>(null);
  const footers = atlasFooters ?? defaults;

  return (
    <section className="space-y-3 rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <div className="flex items-start gap-2">
        <Scale className="mt-0.5 size-4 shrink-0 text-[var(--shell-text-secondary)]" />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <h2 className="text-sm font-medium">{t("settings.mailSignature.atlasFooterTitle")}</h2>
            <p className="text-sm text-[var(--shell-text-muted)]">
              {t("settings.mailSignature.atlasFooterIntro")}
            </p>
          </div>
          <AtlasSignatureSuggestBar
            kind="footers"
            placeholders={placeholders}
            locale={locale}
            onVariants={(variants) => setAtlasFooters(applyFooterVariants(variants, defaults))}
          />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {footers.map((footer) => {
          const preview = renderSignatureHtml({
            templateHtml: footer.templateHtml,
            personalBlockHtml: "",
            placeholders,
          });
          const selected = selectedId === footer.id;
          return (
            <button
              key={footer.id}
              type="button"
              onClick={() => onPick(footer.id, footer.templateHtml)}
              className={cn(
                "flex min-h-[9rem] flex-col rounded-lg border p-3 text-left transition-colors",
                selected
                  ? "border-[var(--shell-accent)] ring-2 ring-[var(--shell-accent)]"
                  : "border-[var(--shell-border-subtle)] hover:bg-[var(--shell-hover-bg)]",
              )}
            >
              <span className="mb-2 text-xs font-medium text-[var(--shell-text-secondary)]">
                {footer.label ?? t(footer.labelKey)}
              </span>
              <div
                className="min-h-0 flex-1 overflow-hidden text-[10px] leading-snug"
                dangerouslySetInnerHTML={{ __html: preview }}
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}
