"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";

import { AtlasSignatureSuggestBar } from "@/components/mail/AtlasSignatureSuggestBar";
import { useLocale, useT } from "@/i18n/useT";
import {
  ATLAS_SIGNATURE_DESIGN_IDS,
  buildAtlasSignatureDesigns,
  type AtlasSignatureDesign,
  type AtlasSignatureDesignId,
} from "@/lib/mail/atlas-signature-designs";
import type { AtlasSignatureSuggestVariant } from "@/lib/mail/atlas-signature-suggest";
import { renderSignatureHtml } from "@/lib/mail/signature-render";
import { cn } from "@/lib/utils";

function applyDesignVariants(
  variants: AtlasSignatureSuggestVariant[],
  fallback: AtlasSignatureDesign[],
): AtlasSignatureDesign[] {
  return ATLAS_SIGNATURE_DESIGN_IDS.map((id, index) => {
    const base = fallback.find((item) => item.id === id) ?? fallback[index];
    const variant = variants.find((item) => item.id === id) ?? variants[index];
    if (!base) {
      return {
        id,
        labelKey: `settings.mailSignature.atlasDesigns.${id}`,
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

export function AtlasSignatureDesignPicker({
  placeholders,
  personalBlockHtml,
  selectedId,
  onPick,
}: {
  placeholders: Record<string, string>;
  personalBlockHtml: string;
  selectedId: AtlasSignatureDesignId | null;
  onPick: (id: AtlasSignatureDesignId, templateHtml: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const defaults = buildAtlasSignatureDesigns(placeholders);
  const [atlasDesigns, setAtlasDesigns] = useState<AtlasSignatureDesign[] | null>(null);
  const designs = atlasDesigns ?? defaults;

  return (
    <section className="space-y-3 rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <div className="flex items-start gap-2">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-[var(--shell-text-secondary)]" />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <h2 className="text-sm font-medium">{t("settings.mailSignature.atlasTitle")}</h2>
            <p className="text-sm text-[var(--shell-text-muted)]">
              {t("settings.mailSignature.atlasIntro")}
            </p>
          </div>
          <AtlasSignatureSuggestBar
            kind="designs"
            placeholders={placeholders}
            locale={locale}
            onVariants={(variants) => setAtlasDesigns(applyDesignVariants(variants, defaults))}
          />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {designs.map((design) => {
          const preview = renderSignatureHtml({
            templateHtml: design.templateHtml,
            personalBlockHtml,
            placeholders,
          });
          const selected = selectedId === design.id;
          return (
            <button
              key={design.id}
              type="button"
              onClick={() => onPick(design.id, design.templateHtml)}
              className={cn(
                "flex min-h-[11rem] flex-col rounded-lg border p-3 text-left transition-colors",
                selected
                  ? "border-[var(--shell-accent)] ring-2 ring-[var(--shell-accent)]"
                  : "border-[var(--shell-border-subtle)] hover:bg-[var(--shell-hover-bg)]",
              )}
            >
              <span className="mb-2 text-xs font-medium text-[var(--shell-text-secondary)]">
                {design.label ?? t(design.labelKey)}
              </span>
              <div
                className="min-h-0 flex-1 overflow-hidden text-[11px] leading-snug"
                dangerouslySetInnerHTML={{ __html: preview }}
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}
