"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { updateDocumentText } from "@/app/(main)/dashboard/finance/_actions/finance-document-texts";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { appToast } from "@/lib/ui/app-toast";
import { DOCUMENT_DETAIL_SECTION_TITLE_CLASS } from "@/lib/ui/document-detail-chrome";

export type DocumentTextTemplateOption = { id: string; name: string; body: string; isDefault: boolean };

/**
 * Einleitung (über der Tabelle) oder Schlusstext (unter den Summen) eines Belegs.
 * Gespeichert null = Standardvorlage gilt; Änderungen machen daraus einen eigenen Text.
 */
export function FinanceDocumentTextField({
  kind,
  documentId,
  part,
  value,
  templates,
  canEdit,
}: {
  kind: "offer" | "order" | "invoice";
  documentId: string;
  part: "intro" | "closing";
  /** Text am Beleg; null = Standardvorlage. */
  value: string | null;
  templates: DocumentTextTemplateOption[];
  canEdit: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const fallback = templates.find((tpl) => tpl.isDefault) ?? null;
  const shown = value ?? fallback?.body ?? "";
  const [text, setText] = useState(shown);
  useEffect(() => setText(shown), [shown]);

  function save(next: string | null) {
    startTransition(async () => {
      const result = await updateDocumentText(kind, documentId, part, next);
      if (!result.ok) {
        appToast.error(t("financeOffers.texts.saveFailed"));
        return;
      }
      router.refresh();
    });
  }

  function commit() {
    if (value === null && text === (fallback?.body ?? "")) return;
    if (text === (value ?? "")) return;
    save(text);
  }

  const label = t(part === "intro" ? "financeOffers.texts.intro" : "financeOffers.texts.closing");
  if (!canEdit) {
    return shown.trim() ? (
      <div className="space-y-1">
        <h2 className={DOCUMENT_DETAIL_SECTION_TITLE_CLASS}>{label}</h2>
        <p className="text-sm whitespace-pre-line">{shown}</p>
      </div>
    ) : null;
  }

  return (
    <div className="space-y-1.5" data-document-text={part}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={DOCUMENT_DETAIL_SECTION_TITLE_CLASS}>{label}</h2>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {templates.length > 0 ? (
            <NativeSelect
              value=""
              aria-label={t("financeOffers.texts.pickTemplate")}
              className="h-7 w-auto text-xs"
              disabled={pending}
              data-document-text-template={part}
              onChange={(e) => {
                const tpl = templates.find((item) => item.id === e.target.value);
                if (!tpl) return;
                setText(tpl.body);
                save(tpl.body);
              }}
            >
              <option value="">{t("financeOffers.texts.pickTemplate")}</option>
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                  {tpl.isDefault ? ` · ${t("financeOffers.texts.default")}` : ""}
                </option>
              ))}
            </NativeSelect>
          ) : null}
          <Link href={Routes.settings.modules.finance.documentTexts} className="ui-link">
            {t("financeOffers.texts.manage")}
          </Link>
        </div>
      </div>
      <textarea
        value={text}
        rows={Math.min(10, Math.max(3, text.split("\n").length + 1))}
        disabled={pending}
        placeholder={t(part === "intro" ? "financeOffers.texts.introPlaceholder" : "financeOffers.texts.closingPlaceholder")}
        data-document-text-input={part}
        className="w-full resize-y rounded-[5px] border border-[var(--input)] bg-transparent px-3 py-2 text-sm leading-relaxed outline-none focus-visible:outline-2 focus-visible:outline-[var(--theme-brand-primary)]"
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
      />
      {value === null && fallback ? (
        <p className="text-xs text-[var(--shell-text-muted)]">{t("financeOffers.texts.usingDefault", { name: fallback.name })}</p>
      ) : null}
    </div>
  );
}
