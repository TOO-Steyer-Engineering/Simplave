"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { FileSpreadsheet, FileText, Presentation, Type } from "lucide-react";
import { appToast } from "@/lib/ui/app-toast";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { useAreaCreateActionBridge } from "@/components/shell/AreaCreateContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { mimeForOfficeKind, resolveOfficeKind, type OfficeKind } from "@/lib/office/formats";
import { ensureOfficeFileName, extensionForOfficeKind } from "@/lib/office/serialize";
import {
  createPlatformDocumentWithUpload,
  renamePlatformDocumentTitle,
} from "@/app/(main)/dashboard/documents/actions";
import { OfficeSaveDialog } from "./OfficeSaveDialog";
import type { OfficeEditorApi } from "./office-editor-api";
import {
  buildOfficeNewHref,
  buildOfficeOpenHref,
  officeHrefWithFileName,
  parseOfficeSearchParams,
  rememberOfficeRecent,
  readOfficeRecent,
  sanitizeOfficeReturnTo,
  type OfficeNewKind,
  type OfficeOpenSpec,
  type OfficeRecentEntry,
} from "@/lib/office/open-href";
import { loadOfficeDocumentBytes } from "@/lib/office/load-document";
import {
  createBlankMarkdown,
  createBlankSheet,
  createBlankSlides,
  createBlankWord,
} from "@/lib/office/blank-files";
import { OFFICE_MAX_BYTES } from "@/lib/office/content-url";
import { OfficeDocumentSurface } from "./OfficeDocumentSurface";
import { cn } from "@/lib/utils";
import { File05 } from "@/components/icons/duotone";

type LoadedDoc = {
  bytes: ArrayBuffer;
  fileName: string;
  mimeType: string;
  kind: OfficeKind;
  href: string;
  documentId?: string;
  /** Neu angelegt und noch nicht gespeichert — Editoren dürfen leer starten. */
  isNew?: boolean;
};

export function OfficeWorkspace() {
  const t = useT();
  const router = useRouter();
  const isMobile = useIsMobile();
  const searchParams = useSearchParams();
  const parsed = useMemo(() => parseOfficeSearchParams(searchParams), [searchParams]);
  const closeHref = sanitizeOfficeReturnTo(searchParams.get("from")) ?? Routes.office.root;
  const [doc, setDoc] = useState<LoadedDoc | null>(null);
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recent, setRecent] = useState<OfficeRecentEntry[]>([]);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const editorApiRef = useRef<OfficeEditorApi | null>(null);

  useEffect(() => {
    setRecent(readOfficeRecent());
  }, [searchParams]);

  useAreaCreateActionBridge("dateien.word", () => {
    router.push(buildOfficeNewHref("word"));
  });
  useAreaCreateActionBridge("dateien.sheet", () => {
    router.push(buildOfficeNewHref("sheet"));
  });
  useAreaCreateActionBridge("dateien.slides", () => {
    router.push(buildOfficeNewHref("slides"));
  });
  useAreaCreateActionBridge("dateien.markdown", () => {
    router.push(buildOfficeNewHref("markdown"));
  });

  const loadSpec = useCallback(
    async (spec: OfficeOpenSpec, href: string) => {
      setLoading(true);
      setError(null);
      setDoc(null);
      try {
        const loaded = await loadOfficeDocumentBytes(spec);
        const kind = resolveOfficeKind({ mimeType: loaded.mimeType, fileName: loaded.fileName });
        const next = { ...loaded, kind, href };
        setDoc(next);
        setFileName(next.fileName);
        rememberOfficeRecent({ href, fileName: next.fileName, mimeType: next.mimeType });
        setRecent(readOfficeRecent());
      } catch (err) {
        setError(err instanceof Error && err.message === "too-large" ? t("office.fileTooLarge") : t("office.loadError"));
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    if (parsed.spec) {
      void loadSpec(parsed.spec, `${Routes.office.root}?${searchParams.toString()}`);
      return;
    }
    if (!parsed.create) {
      setDoc(null);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const blank = await createBlank(parsed.create!);
        if (cancelled) return;
        const fileName = parsed.createFileName || blank.fileName;
        const href = buildOfficeNewHref(parsed.create!, fileName);
        const kind = resolveOfficeKind({ mimeType: blank.mimeType, fileName });
        setDoc({ ...blank, fileName, kind, href, isNew: true });
        setFileName(fileName);
        setRecent(readOfficeRecent());
      } catch {
        if (!cancelled) setError(t("office.loadError"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadSpec, parsed.create, parsed.spec, searchParams, t]);

  const handleLocalFile = useCallback(
    async (file: File) => {
      if (file.size > OFFICE_MAX_BYTES) {
        setError(t("office.fileTooLarge"));
        return;
      }
      const bytes = await file.arrayBuffer();
      const mimeType = file.type || "application/octet-stream";
      const href = buildOfficeOpenHref({
        source: "url",
        fileName: file.name,
        mimeType,
      });
      const kind = resolveOfficeKind({ mimeType, fileName: file.name });
      setDoc({ bytes, fileName: file.name, mimeType, kind, href });
      setFileName(file.name);
      rememberOfficeRecent({ href: `${href}&local=1`, fileName: file.name, mimeType });
      setRecent(readOfficeRecent());
      setError(null);
    },
    [t],
  );

  const resolvedName = useCallback(
    (kind: OfficeKind, name: string) => ensureOfficeFileName(name || t("office.untitled"), extensionForOfficeKind(kind)),
    [t],
  );

  const collectBytes = useCallback(async () => {
    if (!doc) return null;
    const bytes = (await editorApiRef.current?.getBytes()) ?? doc.bytes;
    const name = resolvedName(doc.kind, fileName);
    const mimeType = mimeForOfficeKind(doc.kind, doc.mimeType);
    return { bytes, name, mimeType };
  }, [doc, fileName, resolvedName]);

  const download = useCallback(async () => {
    const file = await collectBytes();
    if (!file) return;
    const blob = new Blob([new Uint8Array(file.bytes)], { type: file.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
  }, [collectBytes]);

  const print = useCallback(() => {
    window.print();
  }, []);

  const persistDocument = useCallback(
    async (payload: { entityType: string; entityId: string; fileName?: string }) => {
      const file = await collectBytes();
      if (!file || !doc) return;
      const saveName = payload.fileName?.trim() || file.name;
      if (payload.entityType !== "none" && !payload.entityId) {
        appToast.error(t("office.saveNeedTarget"));
        return;
      }
      setSaving(true);
      try {
        const fd = new FormData();
        const name = resolvedName(doc.kind, saveName);
        const title = name.replace(/\.[^.]+$/, "") || name;
        fd.set("title", title);
        fd.set("file", new File([new Uint8Array(file.bytes)], name, { type: file.mimeType }));
        if (payload.entityType !== "none") {
          fd.set("primary_entity_type", payload.entityType);
          fd.set("primary_entity_id", payload.entityId);
        }
        const result = await createPlatformDocumentWithUpload(fd);
        if (!result.ok) {
          const errorKey = SAVE_ERROR_KEYS[result.error] ?? "office.saveError.generic";
          appToast.error(t(errorKey));
          return;
        }
        const nextHref = buildOfficeOpenHref({
          source: "document",
          id: result.fileId,
          fileName: name,
          mimeType: file.mimeType,
          returnTo: Routes.files.root,
        });
        setFileName(name);
        setDoc((prev) =>
          prev
            ? {
                ...prev,
                fileName: name,
                mimeType: file.mimeType,
                bytes: file.bytes,
                href: nextHref,
                documentId: result.documentId,
                isNew: false,
              }
            : prev,
        );
        rememberOfficeRecent({ href: nextHref, fileName: name, mimeType: file.mimeType }, doc.href);
        setRecent(readOfficeRecent());
        appToast.success(t("office.saved"));
        setSaveOpen(false);
        if (typeof window !== "undefined") {
          window.history.replaceState(null, "", nextHref);
        }
      } catch {
        appToast.error(t("office.saveError.generic"));
      } finally {
        setSaving(false);
      }
    },
    [collectBytes, doc, resolvedName, t],
  );

  const commitFileName = useCallback(() => {
    if (!doc) return;
    const name = resolvedName(doc.kind, fileName);
    const nextHref = officeHrefWithFileName(doc.href, name);
    setFileName(name);
    setDoc((prev) => (prev ? { ...prev, fileName: name, href: nextHref } : prev));
    rememberOfficeRecent({ href: nextHref, fileName: name, mimeType: doc.mimeType }, doc.href);
    setRecent(readOfficeRecent());
    if (doc.documentId && name !== doc.fileName) {
      const title = name.replace(/\.[^.]+$/, "") || name;
      void renamePlatformDocumentTitle(doc.documentId, title, name);
    }
  }, [doc, fileName, resolvedName]);

  const title = doc ? (
    <span className="relative z-30 flex min-w-0 items-center gap-2 overflow-visible">
      <File05 className="size-4 shrink-0 text-[var(--shell-text-muted)]" aria-hidden />
      <input
        value={fileName}
        onChange={(e) => setFileName(e.target.value)}
        onBlur={commitFileName}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            (e.currentTarget as HTMLInputElement).blur();
          }
        }}
        aria-label={t("office.renameAria")}
        className="relative z-30 h-8 min-w-[8rem] max-w-[min(100%,24rem)] rounded-lg border border-transparent bg-transparent px-1.5 text-base font-semibold text-[var(--shell-text-primary)] outline-none focus-visible:border-[var(--theme-brand-primary)] focus-visible:bg-[var(--shell-card-bg)] focus-visible:shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--theme-brand-primary)_40%,transparent)] sm:text-lg"
      />
    </span>
  ) : (
    t("office.title")
  );
  const showHome = !parsed.spec && !parsed.create && !doc;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ShellPageTitle
        title={title}
        trailing={
          doc ? (
            <div className="flex items-center gap-1.5">
              <Button type="button" size="sm" onClick={() => setSaveOpen(true)}>
                {t("office.save")}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => void download()}>
                {t("office.download")}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={print} className="max-sm:hidden">
                {t("office.print")}
              </Button>
              <Link href={closeHref} className={buttonClasses({ variant: "outline", size: "sm" })}>
                {t("office.close")}
              </Link>
            </div>
          ) : null
        }
      />
      <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] shadow-sm">
        {loading ? (
          <p className="p-8 text-sm text-[var(--shell-text-secondary)]">{t("office.loading")}</p>
        ) : error ? (
          <p className="p-8 text-sm text-[var(--shell-text-secondary)]">{error}</p>
        ) : showHome ? (
          <OfficeHome recent={recent} onLocalFile={handleLocalFile} />
        ) : doc ? (
          <div className="min-h-[min(70vh,720px)] flex-1 overflow-hidden">
            <OfficeDocumentSurface
              kind={doc.kind}
              bytes={doc.bytes}
              fileName={fileName || doc.fileName}
              mimeType={doc.mimeType}
              isNewDocument={doc.isNew === true}
              editable
              editorRef={editorApiRef}
              onAdoptFile={(file) => void handleLocalFile(file)}
            />
          </div>
        ) : null}
      </div>
      <OfficeSaveDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        pending={saving}
        initialFileName={fileName}
        onSave={persistDocument}
      />
    </div>
  );
}

function OfficeHome({
  recent,
  onLocalFile,
}: {
  recent: OfficeRecentEntry[];
  onLocalFile: (file: File) => void | Promise<void>;
}) {
  const t = useT();
  const [dragOver, setDragOver] = useState(false);

  const cards: { kind: OfficeNewKind; title: string; hint: string; icon: typeof FileText }[] = [
    { kind: "word", title: t("office.newWord"), hint: t("office.newWordHint"), icon: FileText },
    { kind: "sheet", title: t("office.newSheet"), hint: t("office.newSheetHint"), icon: FileSpreadsheet },
    { kind: "slides", title: t("office.newSlides"), hint: t("office.newSlidesHint"), icon: Presentation },
    { kind: "markdown", title: t("office.newMarkdown"), hint: t("office.newMarkdownHint"), icon: Type },
  ];

  return (
    <div className="flex flex-1 flex-col gap-8 p-6 max-sm:gap-4 max-sm:p-3 max-sm:pt-2">
      <section>
        <h2 className="text-sm font-medium text-[var(--shell-text-primary)]">{t("office.homeTitle")}</h2>
        <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{t("office.homeHint")}</p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.kind}
                href={buildOfficeNewHref(card.kind)}
                className="rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 transition-colors hover:bg-[var(--shell-muted-bg)]"
              >
                <Icon className="size-5 text-[var(--theme-brand-primary)]" aria-hidden />
                <p className="mt-3 text-sm font-medium text-[var(--shell-text-primary)]">{card.title}</p>
                <p className="mt-0.5 text-xs text-[var(--shell-text-muted)]">{card.hint}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <label
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-10 text-center text-sm",
          dragOver
            ? "border-transparent bg-[var(--theme-tint)] text-[var(--theme-ink)]"
            : "border-[var(--shell-border-subtle)] text-[var(--shell-text-secondary)]",
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void onLocalFile(file);
        }}
      >
        {t("office.dropzone")}
        <input
          type="file"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onLocalFile(file);
            e.target.value = "";
          }}
        />
      </label>

      <section>
        <h2 className="text-sm font-medium text-[var(--shell-text-primary)]">{t("office.recentTitle")}</h2>
        {recent.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--shell-text-muted)]">{t("office.recentEmpty")}</p>
        ) : (
          <ul className="mt-2 divide-y divide-[var(--shell-border-subtle)]">
            {recent.map((item) => (
              <li key={`${item.href}-${item.openedAt}`}>
                <Link
                  href={item.href}
                  className="flex items-center justify-between gap-3 py-2 text-sm hover:underline"
                >
                  <span className="truncate text-[var(--shell-text-primary)]">{item.fileName}</span>
                  <span className="shrink-0 text-xs text-[var(--shell-text-muted)]">
                    {new Date(item.openedAt).toLocaleString()}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

const SAVE_ERROR_KEYS: Record<string, string> = {
  auth: "office.saveError.auth",
  forbidden: "office.saveError.forbidden",
  no_tenant: "office.saveError.no_tenant",
  module_disabled: "office.saveError.module_disabled",
  title_required: "office.saveError.title_required",
  file_required: "office.saveError.file_required",
  file_too_large: "office.saveError.file_too_large",
  invalid_type: "office.saveError.invalid_type",
};

async function createBlank(kind: OfficeNewKind) {
  switch (kind) {
    case "word":
      return createBlankWord();
    case "sheet":
      return createBlankSheet();
    case "slides":
      return createBlankSlides();
    case "markdown":
      return createBlankMarkdown();
  }
}
