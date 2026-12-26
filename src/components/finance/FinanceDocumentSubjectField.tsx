"use client";

import { useEffect, useState, useTransition } from "react";
import { useT } from "@/i18n/useT";
import { FinanceLineRememberedCombobox } from "@/components/finance/FinanceLineRememberedCombobox";
import { FINANCE_DOCUMENT_SUBJECT_MAX_LEN } from "@/lib/finance/finance-document-subject";
import { catalogContainsLabel, normalizeCatalogLabel } from "@/lib/finance/finance-line-catalog";
import {
  forgetDocumentLineCatalogAction,
  listDocumentLineCatalogAction,
  rememberDocumentLineCatalogAction,
} from "@/app/(main)/dashboard/finance/_actions/finance-line-catalog";
import {
  updateFinanceDocumentSubject,
  type FinanceDocumentSubjectKind,
} from "@/app/(main)/dashboard/finance/_actions/update-finance-document-subject";

type Props = {
  kind: FinanceDocumentSubjectKind;
  id: string;
  initialSubject: string | null;
  canWrite: boolean;
};

export function FinanceDocumentSubjectField({ kind, id, initialSubject, canWrite }: Props) {
  const t = useT();
  const [value, setValue] = useState(initialSubject ?? "");
  const [saved, setSaved] = useState(initialSubject ?? "");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    void listDocumentLineCatalogAction()
      .then((catalog) => {
        if (!cancelled) setSubjects(catalog.subjects);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  function rememberSubject(label: string) {
    const normalized = normalizeCatalogLabel(label).slice(0, FINANCE_DOCUMENT_SUBJECT_MAX_LEN);
    if (!normalized) return;
    setSubjects((prev) => (catalogContainsLabel(prev, normalized) ? prev : [...prev, normalized]));
    void rememberDocumentLineCatalogAction("subject", normalized);
  }

  function forgetSubject(label: string) {
    const normalized = normalizeCatalogLabel(label);
    if (!normalized) return;
    setSubjects((prev) => prev.filter((item) => item.toLowerCase() !== normalized.toLowerCase()));
    void forgetDocumentLineCatalogAction("subject", normalized);
  }

  function save(next: string) {
    if (next === saved) return;
    setError(null);
    startTransition(async () => {
      const result = await updateFinanceDocumentSubject({ kind, id, subject: next });
      if (!result.ok) {
        setError(
          result.error === "too_long"
            ? t("finance.common.subjectTooLong")
            : t("common.saveError") === "common.saveError"
              ? t("projects.form.updateError")
              : t("common.saveError"),
        );
        return;
      }
      setSaved(next);
    });
  }

  return (
    <div className="grid gap-1 text-sm">
      <span className="text-[var(--shell-text-muted)]">{t("finance.common.subject")}</span>
      {canWrite ? (
        <div className="mt-1 min-w-0">
          <FinanceLineRememberedCombobox
            kind="subject"
            value={value}
            options={subjects}
            disabled={false}
            placeholder={t("finance.common.subjectPlaceholder")}
            onChange={(next) => setValue(next.slice(0, FINANCE_DOCUMENT_SUBJECT_MAX_LEN))}
            onCommit={(next) => {
              if (pending) return;
              const clipped = next.slice(0, FINANCE_DOCUMENT_SUBJECT_MAX_LEN);
              setValue(clipped);
              save(clipped);
            }}
            onRemember={rememberSubject}
            onForget={forgetSubject}
          />
        </div>
      ) : (
        <p className="font-medium">{initialSubject?.trim() || "—"}</p>
      )}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
