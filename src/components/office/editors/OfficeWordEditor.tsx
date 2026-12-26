"use client";

import { useEffect, useImperativeHandle, useState, type CSSProperties, type Ref } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { useT } from "@/i18n/useT";
import { officeWordExtensions } from "@/lib/office/editor-extensions";
import {
  DEFAULT_PAGE_SETUP,
  pageMarginMm,
  pageSizeMm,
  type OfficePageSetup,
  type OfficeWordView,
} from "@/lib/office/page-setup";
import { OfficeWordToolbar } from "../OfficeEditorToolbar";
import {
  createWordFromParagraphs,
  extractDocxPageSetup,
  extractDocxParagraphs,
  htmlToParagraphs,
  paragraphsToHtml,
} from "@/lib/office/serialize";
import type { OfficeEditorApi } from "../office-editor-api";

type Props = {
  bytes: ArrayBuffer;
  mode: "docx" | "markdown" | "text";
  editorRef?: Ref<OfficeEditorApi | null>;
};

export function OfficeWordEditor({ bytes, mode, editorRef }: Props) {
  const t = useT();
  const [initialHtml, setInitialHtml] = useState<string | null>(null);
  const [page, setPage] = useState<OfficePageSetup>(DEFAULT_PAGE_SETUP);
  const [view, setView] = useState<OfficeWordView>("print");

  useEffect(() => {
    let cancelled = false;
    setInitialHtml(null);
    (async () => {
      if (mode === "docx") {
        try {
          const [paragraphs, setup] = await Promise.all([
            extractDocxParagraphs(bytes),
            extractDocxPageSetup(bytes),
          ]);
          if (!cancelled) {
            setInitialHtml(paragraphsToHtml(paragraphs));
            setPage(setup);
          }
        } catch {
          if (!cancelled) {
            setInitialHtml("<p></p>");
            setPage(DEFAULT_PAGE_SETUP);
          }
        }
        return;
      }
      const text = new TextDecoder().decode(bytes);
      if (!cancelled) {
        setPage(DEFAULT_PAGE_SETUP);
        setInitialHtml(
          text
            .split(/\n{2,}/)
            .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
            .join("") || "<p></p>",
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bytes, mode]);

  const editor = useEditor(
    {
      extensions: officeWordExtensions(t("office.editorPlaceholder")),
      content: initialHtml ?? "<p></p>",
      immediatelyRender: false,
      editorProps: {
        attributes: {
          class:
            "office-word-surface min-h-full outline-none text-sm leading-relaxed text-[var(--shell-text-primary)] [&_a]:text-[var(--theme-brand-primary)] [&_a]:underline [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--shell-border-subtle)] [&_blockquote]:pl-3 [&_h1]:mb-3 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_hr]:my-4 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_table]:my-3 [&_table]:w-full [&_td]:border [&_td]:border-[var(--shell-border-subtle)] [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-[var(--shell-border-subtle)] [&_th]:bg-[var(--shell-muted-bg)] [&_th]:px-2 [&_th]:py-1 [&_u]:underline [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_p]:mb-2",
        },
      },
    },
    [initialHtml],
  );

  useImperativeHandle(editorRef, () => ({
    async getBytes() {
      if (!editor) return bytes;
      const html = editor.getHTML();
      if (mode === "markdown" || mode === "text") {
        return new TextEncoder().encode(editor.getText()).buffer;
      }
      return createWordFromParagraphs(htmlToParagraphs(html), page);
    },
  }));

  if (!initialHtml || !editor) {
    return <p className="p-6 text-sm text-[var(--shell-text-secondary)]">{t("office.loading")}</p>;
  }

  const dim = pageSizeMm(page);
  const margin = pageMarginMm(page);
  const paperStyle: CSSProperties =
    view === "web"
      ? { width: "100%", minHeight: "100%", padding: "24px 32px" }
      : {
          width: view === "width" ? `min(100%, ${dim.w}mm)` : `${dim.w}mm`,
          minHeight: `${dim.h}mm`,
          padding: `${margin}mm`,
        };

  return (
    <div className="flex h-full flex-col">
      <OfficeWordToolbar
        editor={editor}
        page={page}
        view={view}
        onPageChange={(patch) => setPage((prev) => ({ ...prev, ...patch }))}
        onViewChange={setView}
      />
      <div className="min-h-0 flex-1 overflow-auto bg-[var(--shell-muted-bg)]">
        <div
          className={
            view === "web"
              ? "mx-auto min-h-full bg-white"
              : "mx-auto my-6 bg-white shadow-[0_8px_28px_rgba(15,23,42,0.12)]"
          }
          style={paperStyle}
        >
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
