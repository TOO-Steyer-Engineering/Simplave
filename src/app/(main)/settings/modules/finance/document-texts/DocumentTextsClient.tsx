"use client";

import { useState, useTransition } from "react";
import { Plus, Star, Trash2 } from "lucide-react";

import {
  deleteDocumentTextTemplate,
  saveDocumentTextTemplate,
} from "@/app/(main)/dashboard/finance/_actions/finance-document-texts";
import { TreePageSection } from "@/components/layout/tree-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/useT";
import { FINANCE_MAIL_PLACEHOLDERS } from "@/lib/finance/document-mail-template";
import type { DocumentTextKind, DocumentTextPart, DocumentTextTemplate } from "@/lib/finance/document-texts.server";
import { appToast } from "@/lib/ui/app-toast";
import { cn } from "@/lib/utils";

const KINDS: DocumentTextKind[] = ["offer", "order", "invoice"];
const PARTS: DocumentTextPart[] = ["intro", "closing"];

type Draft = DocumentTextTemplate & { dirty?: boolean };

export function DocumentTextsClient({ initial, canEdit }: { initial: DocumentTextTemplate[]; canEdit: boolean }) {
  const t = useT();
  const [kind, setKind] = useState<DocumentTextKind>("offer");
  const [items, setItems] = useState<Draft[]>(initial);
  const [pending, startTransition] = useTransition();

  function patch(id: string, change: Partial<Draft>) {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...change, dirty: true } : item)));
  }

  function add(part: DocumentTextPart) {
    const id = `new-${Date.now()}`;
    setItems((prev) => [
      ...prev,
      { id, docKind: kind, part, name: "", body: "", isDefault: !prev.some((i) => i.docKind === kind && i.part === part), dirty: true },
    ]);
  }

  function save(item: Draft) {
    startTransition(async () => {
      const result = await saveDocumentTextTemplate({
        id: item.id.startsWith("new-") ? undefined : item.id,
        docKind: item.docKind,
        part: item.part,
        name: item.name,
        body: item.body,
        isDefault: item.isDefault,
      });
      if (!result.ok) {
        appToast.error(t(result.error === "name_required" ? "financeOffers.texts.nameRequired" : "financeOffers.texts.saveFailed"));
        return;
      }
      setItems((prev) =>
        prev.map((other) => {
          if (other.id === item.id) return { ...other, id: result.id, dirty: false };
          if (item.isDefault && other.docKind === item.docKind && other.part === item.part) return { ...other, isDefault: false };
          return other;
        }),
      );
      appToast.success(t("financeOffers.texts.saved"));
    });
  }

  function remove(item: Draft) {
    if (item.id.startsWith("new-")) {
      setItems((prev) => prev.filter((other) => other.id !== item.id));
      return;
    }
    startTransition(async () => {
      const result = await deleteDocumentTextTemplate(item.id);
      if (!result.ok) {
        appToast.error(t("financeOffers.texts.saveFailed"));
        return;
      }
      setItems((prev) => prev.filter((other) => other.id !== item.id));
    });
  }

  return (
    <>
      <TreePageSection>
        <p className="mb-4 max-w-3xl text-sm text-[var(--shell-text-secondary)]">{t("financeOffers.texts.settingsIntro")}</p>
        <div className="mb-2 flex flex-wrap gap-1.5" role="tablist">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              onClick={() => setKind(k)}
              className={cn(
                "rounded-[5px] px-3 py-1.5 text-sm",
                kind === k ? "bg-[var(--theme-badge-soft-bg)] font-medium text-company-primary" : "hover:bg-muted/50",
              )}
            >
              {t(`financeMail.settings.kind.${k}`)}
            </button>
          ))}
        </div>
        <p className="text-xs text-[var(--shell-text-muted)]">
          {t("financeMail.settings.placeholders")}:{" "}
          {FINANCE_MAIL_PLACEHOLDERS.map((token) => (
            <code key={token} className="mr-1.5 font-mono" title={t(`financeMail.settings.ph.${token}`)}>{`{${token}}`}</code>
          ))}
        </p>
      </TreePageSection>

      {PARTS.map((part) => {
        const list = items.filter((item) => item.docKind === kind && item.part === part);
        return (
          <TreePageSection key={part}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">
                {t(part === "intro" ? "financeOffers.texts.intro" : "financeOffers.texts.closing")}
              </h2>
              {canEdit ? (
                <Button type="button" variant="outline" size="sm" onClick={() => add(part)} data-add-text-template={part}>
                  <Plus className="size-3.5" aria-hidden />
                  {t("financeOffers.texts.newTemplate")}
                </Button>
              ) : null}
            </div>
            {list.length === 0 ? (
              <p className="text-sm text-[var(--shell-text-muted)]">{t("financeOffers.texts.none")}</p>
            ) : (
              <div className="grid max-w-3xl gap-4">
                {list.map((item) => (
                  <div key={item.id} className="grid gap-2 rounded-[5px] border border-[var(--shell-border-subtle)] p-3" data-text-template={item.id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        value={item.name}
                        disabled={!canEdit || pending}
                        placeholder={t("financeOffers.texts.namePlaceholder")}
                        className="max-w-sm"
                        onChange={(e) => patch(item.id, { name: e.target.value })}
                      />
                      <button
                        type="button"
                        disabled={!canEdit || pending}
                        onClick={() => patch(item.id, { isDefault: !item.isDefault })}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-[5px] px-2 py-1 text-xs",
                          item.isDefault ? "bg-[var(--theme-badge-soft-bg)] text-company-primary" : "text-[var(--shell-text-secondary)] hover:bg-muted/50",
                        )}
                      >
                        <Star className={cn("size-3.5", item.isDefault && "fill-current")} aria-hidden />
                        {t("financeOffers.texts.default")}
                      </button>
                    </div>
                    <textarea
                      value={item.body}
                      rows={5}
                      disabled={!canEdit || pending}
                      onChange={(e) => patch(item.id, { body: e.target.value })}
                      className="w-full resize-y rounded-[5px] border border-[var(--input)] bg-transparent px-3 py-2 text-sm leading-relaxed outline-none focus-visible:outline-2 focus-visible:outline-[var(--theme-brand-primary)]"
                    />
                    {canEdit ? (
                      <div className="flex gap-2">
                        <Button type="button" size="sm" disabled={pending || !item.dirty} onClick={() => save(item)}>
                          {t("common.save")}
                        </Button>
                        <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => remove(item)}>
                          <Trash2 className="size-3.5" aria-hidden />
                          {t("common.delete")}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </TreePageSection>
        );
      })}
    </>
  );
}
