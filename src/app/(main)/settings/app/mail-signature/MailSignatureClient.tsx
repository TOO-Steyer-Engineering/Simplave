"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/useT";
import { applySignatureFieldOverrides } from "@/lib/mail/signature-placeholders";
import { renderSignatureHtml, signatureHtmlToText } from "@/lib/mail/signature-render";
import { savePersonalSignature, type PersonalSignature } from "./actions";

export type PersonalSignatureDraft = {
  personalBlockHtml: string;
  jobTitle: string;
  department: string;
  phone: string;
  mobile: string;
};

/**
 * Persönliche Signatur-Ebene: WYSIWYG-Zusatzblock plus vier Korrekturfelder.
 *
 * Leere Korrekturfelder bedeuten „HR-Wert gilt" — deshalb steht der HR-Wert als
 * Platzhaltertext im Feld, sodass sichtbar ist, was ohne Eingabe verwendet wird.
 */
export function MailSignatureClient({
  initial,
  hidePreview = false,
  onDraftChange,
  applyPersonalHtml,
}: {
  initial: PersonalSignature;
  hidePreview?: boolean;
  onDraftChange?: (draft: PersonalSignatureDraft) => void;
  applyPersonalHtml?: string | null;
}) {
  const t = useT();
  const [jobTitle, setJobTitle] = useState(initial.jobTitle);
  const [department, setDepartment] = useState(initial.department);
  const [phone, setPhone] = useState(initial.phone);
  const [mobile, setMobile] = useState(initial.mobile);
  const [blockHtml, setBlockHtml] = useState(initial.personalBlockHtml);
  const [saving, startSaving] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const appliedRef = useRef(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false }),
      Link.configure({ openOnClick: false }),
      Image,
      TableKit.configure({ table: { resizable: false } }),
    ],
    content: "",
    immediatelyRender: false,
    onUpdate({ editor: current }) {
      setBlockHtml(current.getHTML());
    },
  });

  // Gleicher Fallstrick wie im Composer: `useEditor` liefert beim ersten Render
  // null, und `editor?.commands` verpufft still. Deshalb `editor` in den
  // Dependencies und Anwenden erst, wenn er existiert.
  useEffect(() => {
    if (!editor || appliedRef.current) return;
    appliedRef.current = true;
    editor.commands.setContent(initial.personalBlockHtml || "<p></p>");
  }, [editor, initial.personalBlockHtml]);

  useEffect(() => {
    if (!editor || !applyPersonalHtml) return;
    editor.commands.setContent(applyPersonalHtml);
    setBlockHtml(applyPersonalHtml);
  }, [editor, applyPersonalHtml]);

  useEffect(() => {
    onDraftChange?.({
      personalBlockHtml: blockHtml,
      jobTitle,
      department,
      phone,
      mobile,
    });
  }, [blockHtml, jobTitle, department, phone, mobile, onDraftChange]);

  const placeholders = useMemo(
    () =>
      applySignatureFieldOverrides(
        initial.placeholders,
        { jobTitle, department, phone, mobile },
        initial.hrDefaults,
      ),
    [initial.placeholders, initial.hrDefaults, jobTitle, department, phone, mobile],
  );

  const livePreviewHtml = useMemo(
    () =>
      renderSignatureHtml({
        templateHtml: initial.templateHtml,
        personalBlockHtml: blockHtml,
        placeholders,
      }),
    [initial.templateHtml, blockHtml, placeholders],
  );
  const livePreviewText = useMemo(
    () => signatureHtmlToText(livePreviewHtml),
    [livePreviewHtml],
  );

  function handleSave() {
    startSaving(async () => {
      const res = await savePersonalSignature({
        personalBlockHtml: editor?.getHTML() ?? "",
        jobTitle,
        department,
        phone,
        mobile,
      });
      if (res.ok) {
        setMessage(t("settings.mailSignature.saved"));
        return;
      }
      setMessage(res.error_code);
    });
  }

  async function handleCopy() {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([livePreviewHtml], { type: "text/html" }),
        "text/plain": new Blob([livePreviewText], { type: "text/plain" }),
      }),
    ]);
    setMessage(t("settings.mailSignature.copied"));
  }

  const hasSignature = livePreviewHtml.trim() !== "";

  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-sm text-[var(--shell-text-muted)]">
        {t("settings.mailSignature.intro")}
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field
          label={t("settings.mailSignature.jobTitle")}
          value={jobTitle}
          onChange={setJobTitle}
          placeholder={initial.hrDefaults.jobTitle}
          disabled={saving}
        />
        <Field
          label={t("settings.mailSignature.department")}
          value={department}
          onChange={setDepartment}
          placeholder={initial.hrDefaults.department}
          disabled={saving}
        />
        <Field
          label={t("settings.mailSignature.phone")}
          value={phone}
          onChange={setPhone}
          placeholder={initial.hrDefaults.phone}
          disabled={saving}
        />
        <Field
          label={t("settings.mailSignature.mobile")}
          value={mobile}
          onChange={setMobile}
          placeholder=""
          disabled={saving}
        />
      </div>

      <div>
        <p className="mb-1 text-sm text-[var(--shell-text-muted)]">
          {t("settings.mailSignature.personalBlock")}
        </p>
        <div className="min-h-[7rem] rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
          <EditorContent editor={editor} />
        </div>
      </div>

      {hidePreview ? null : (
        <div>
          <p className="mb-1 text-sm text-[var(--shell-text-muted)]">
            {t("settings.mailSignature.preview")}
          </p>
          <div
            className="min-h-[6rem] overflow-x-auto rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-3 text-sm"
            dangerouslySetInnerHTML={{ __html: livePreviewHtml }}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" onClick={handleSave} disabled={saving}>
          {t("settings.mailSignature.save")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            window.location.href = "/api/mail/signature/outlook";
          }}
          disabled={!hasSignature}
        >
          {t("settings.mailSignature.exportOutlook")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleCopy}
          disabled={!hasSignature || saving}
        >
          {t("settings.mailSignature.copyClipboard")}
        </Button>
        {message ? (
          <span className="text-sm text-[var(--shell-text-secondary)]">{message}</span>
        ) : null}
      </div>

      <p className="max-w-3xl text-sm text-[var(--shell-text-muted)]">
        {t("settings.mailSignature.outlookHint")}
      </p>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  disabled: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-[var(--shell-text-muted)]">{label}</span>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
      />
    </label>
  );
}
