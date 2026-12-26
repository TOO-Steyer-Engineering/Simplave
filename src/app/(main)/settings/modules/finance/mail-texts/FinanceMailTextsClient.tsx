"use client";

import { useMemo, useRef, useState, useTransition } from "react";

import {
  saveFinanceMailText,
  setFinanceSendMode,
  type FinanceSendMode,
} from "@/app/(main)/dashboard/finance/_actions/finance-document-send";
import { TreePageSection } from "@/components/layout/tree-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useI18n } from "@/i18n/I18nProvider";
import {
  FINANCE_MAIL_KINDS,
  FINANCE_MAIL_PLACEHOLDERS,
  resolveFinanceMailText,
  withFinanceMailText,
  type FinanceMailKind,
  type FinanceMailText,
} from "@/lib/finance/document-mail-template";
import { appToast } from "@/lib/ui/app-toast";
import { cn } from "@/lib/utils";

export function FinanceMailTextsClient({
  initialTexts,
  defaults,
  locales,
  initialLocale,
  canEdit,
  initialMode,
}: {
  initialTexts: unknown;
  defaults: Record<string, Record<string, FinanceMailText>>;
  locales: string[];
  initialLocale: string;
  canEdit: boolean;
  initialMode: FinanceSendMode | null;
}) {
  const { t, locale: uiLocale } = useI18n();
  const [texts, setTexts] = useState<unknown>(initialTexts);
  const [kind, setKind] = useState<FinanceMailKind>("offer");
  const [locale, setLocale] = useState(initialLocale);
  const fallback = defaults[locale]?.[kind] ?? { subject: "", body: "" };
  const current = resolveFinanceMailText(texts, kind, locale, fallback);
  const [subject, setSubject] = useState(current.subject);
  const [body, setBody] = useState(current.body);
  const [mode, setMode] = useState<FinanceSendMode | null>(initialMode);
  const [pending, startTransition] = useTransition();
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const languageName = useMemo(() => {
    try {
      const names = new Intl.DisplayNames([uiLocale], { type: "language" });
      return (code: string) => names.of(code) ?? code;
    } catch {
      return (code: string) => code;
    }
  }, [uiLocale]);

  const isCustom = (k: FinanceMailKind, l: string) => {
    const stored = (texts && typeof texts === "object" ? texts : {}) as Record<string, Record<string, unknown>>;
    return Boolean(stored[k]?.[l]);
  };

  function select(nextKind: FinanceMailKind, nextLocale: string) {
    setKind(nextKind);
    setLocale(nextLocale);
    const text = resolveFinanceMailText(texts, nextKind, nextLocale, defaults[nextLocale]?.[nextKind] ?? { subject: "", body: "" });
    setSubject(text.subject);
    setBody(text.body);
  }

  function insertPlaceholder(token: string) {
    const el = bodyRef.current;
    const value = `{${token}}`;
    if (!el) {
      setBody((b) => b + value);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + value + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + value.length, start + value.length);
    });
  }

  function save(useDefault: boolean) {
    // Unveränderter Standardtext wird nicht gespeichert, damit spätere Standardtexte greifen.
    const same = subject === fallback.subject && body === fallback.body;
    const nextSubject = useDefault || same ? "" : subject;
    const nextBody = useDefault || same ? "" : body;
    startTransition(async () => {
      const result = await saveFinanceMailText(kind, locale, nextSubject, nextBody);
      if (!result.ok) {
        appToast.error(t(result.error));
        return;
      }
      const stored = nextSubject || nextBody ? { subject: nextSubject, body: nextBody } : null;
      setTexts((prev: unknown) => withFinanceMailText(prev, kind, locale, stored));
      if (useDefault) {
        setSubject(fallback.subject);
        setBody(fallback.body);
      }
      appToast.success(t("financeMail.settings.saved"));
    });
  }

  function changeMode(next: FinanceSendMode | null) {
    const previous = mode;
    setMode(next);
    startTransition(async () => {
      const result = await setFinanceSendMode(next);
      if (!result.ok) {
        setMode(previous);
        appToast.error(t(result.error));
      }
    });
  }

  return (
    <>
      <TreePageSection>
        <p className="mb-4 max-w-3xl text-sm text-[var(--shell-text-secondary)]">{t("financeMail.settings.intro")}</p>

        <div className="mb-4 flex flex-wrap gap-1.5" role="tablist">
          {FINANCE_MAIL_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              data-mail-kind={k}
              onClick={() => select(k, locale)}
              className={cn(
                "rounded-[5px] px-3 py-1.5 text-sm",
                kind === k ? "bg-[var(--theme-badge-soft-bg)] font-medium text-company-primary" : "hover:bg-muted/50",
              )}
            >
              {t(`financeMail.settings.kind.${k}`)}
            </button>
          ))}
        </div>

        <div className="grid max-w-3xl gap-4">
          <label className="grid gap-1.5 text-sm">
            <span className="text-[var(--shell-text-muted)]">{t("financeMail.settings.language")}</span>
            <NativeSelect
              value={locale}
              onChange={(e) => select(kind, e.target.value)}
              className="max-w-xs"
              data-mail-locale
            >
              {locales.map((l) => (
                <option key={l} value={l}>
                  {languageName(l)}
                  {isCustom(kind, l) ? ` · ${t("financeMail.settings.customized")}` : ""}
                </option>
              ))}
            </NativeSelect>
          </label>

          <label className="grid gap-1.5 text-sm">
            <span className="text-[var(--shell-text-muted)]">{t("financeMail.settings.subject")}</span>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!canEdit} data-mail-subject />
          </label>

          <label className="grid gap-1.5 text-sm">
            <span className="text-[var(--shell-text-muted)]">{t("financeMail.settings.body")}</span>
            <textarea
              ref={bodyRef}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              disabled={!canEdit}
              rows={12}
              data-mail-body
              className="w-full resize-y rounded-[5px] border border-[var(--input)] bg-transparent px-3 py-2 text-sm leading-relaxed outline-none focus-visible:outline-2 focus-visible:outline-[var(--theme-brand-primary)] disabled:opacity-70"
            />
          </label>

          <div className="grid gap-2 text-sm">
            <span className="text-[var(--shell-text-muted)]">{t("financeMail.settings.placeholders")}</span>
            <div className="flex flex-wrap gap-1.5">
              {FINANCE_MAIL_PLACEHOLDERS.map((token) => (
                <button
                  key={token}
                  type="button"
                  disabled={!canEdit}
                  title={t(`financeMail.settings.ph.${token}`)}
                  onClick={() => insertPlaceholder(token)}
                  className="rounded-[4px] border border-[var(--shell-border-subtle)] px-2 py-0.5 font-mono text-xs hover:bg-muted/50 disabled:opacity-60"
                >
                  {`{${token}}`}
                </button>
              ))}
            </div>
          </div>

          {canEdit ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={pending} onClick={() => save(false)} data-mail-save>
                {t("financeMail.settings.save")}
              </Button>
              <Button type="button" variant="outline" disabled={pending || !isCustom(kind, locale)} onClick={() => save(true)}>
                {t("financeMail.settings.reset")}
              </Button>
            </div>
          ) : (
            <p className="text-xs text-[var(--shell-text-muted)]">{t("financeMail.settings.readOnly")}</p>
          )}
        </div>
      </TreePageSection>

      <TreePageSection>
        <h2 className="mb-1 text-sm font-semibold">{t("financeMail.settings.myMode")}</h2>
        <p className="mb-3 text-xs text-[var(--shell-text-secondary)]">{t("financeMail.settings.myModeHint")}</p>
        <div className="grid max-w-md gap-2 text-sm" role="radiogroup">
          {(
            [
              [null, "financeMail.settings.modeAsk"],
              ["simplave", "financeMail.settings.modeSimplave"],
              ["draft", "financeMail.settings.modeDraft"],
              ["share", "financeMail.settings.modeShare"],
              ["external", "financeMail.settings.modeExternal"],
            ] as const
          ).map(([value, key]) => (
            <label key={key} className="flex items-center gap-2">
              <input
                type="radio"
                name="finance-send-mode"
                checked={mode === value}
                disabled={pending}
                onChange={() => changeMode(value)}
                data-send-mode-setting={value ?? "ask"}
              />
              {t(key)}
            </label>
          ))}
        </div>
      </TreePageSection>
    </>
  );
}
