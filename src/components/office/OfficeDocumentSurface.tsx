"use client";

import { useEffect, useImperativeHandle, useState, type Ref } from "react";
import type { OfficeKind } from "@/lib/office/formats";
import { isOfficeEditable } from "@/lib/office/formats";
import { OfficeDocxViewer } from "./viewers/OfficeDocxViewer";
import { OfficeImageViewer } from "./viewers/OfficeImageViewer";
import { OfficePdfViewer } from "./viewers/OfficePdfViewer";
import { OfficePptxViewer } from "./viewers/OfficePptxViewer";
import { OfficeTextViewer } from "./viewers/OfficeTextViewer";
import { OfficeXlsxViewer } from "./viewers/OfficeXlsxViewer";
import { OfficeWordEditor } from "./editors/OfficeWordEditor";
import { OfficeSheetEditor } from "./editors/OfficeSheetEditor";
import { OfficeSlidesEditor } from "./editors/OfficeSlidesEditor";
import { GenOfficeEditor } from "./editors/GenOfficeEditor";
import { useGenOfficeApp } from "./editors/use-genoffice";
import { useT } from "@/i18n/useT";
import type { OfficeEditorApi } from "./office-editor-api";

type Props = {
  kind: OfficeKind;
  bytes: ArrayBuffer;
  fileName: string;
  mimeType: string;
  compact?: boolean;
  /** Zoom kommt von außen (Mail-Vorschau-Header), keine innere Zoom-Leiste. */
  zoomScale?: number;
  editable?: boolean;
  /** Frisch angelegtes Dokument, noch nicht in der Ablage. */
  isNewDocument?: boolean;
  editorRef?: Ref<OfficeEditorApi | null>;
  /** Datei, die im Editor selbst geöffnet wurde, an die Hülle übergeben. */
  onAdoptFile?: (file: File) => void;
};

export function OfficeDocumentSurface({
  kind,
  bytes,
  fileName,
  mimeType,
  compact,
  zoomScale,
  editable = false,
  isNewDocument = false,
  editorRef,
  onAdoptFile,
}: Props) {
  const t = useT();
  const canEdit = editable && !compact && isOfficeEditable(kind);
  const genoffice = useGenOfficeApp(kind);
  const [genofficeFailed, setGenofficeFailed] = useState(false);

  useEffect(() => {
    setGenofficeFailed(false);
  }, [bytes, kind]);

  // Der Renderer ist ein eigenes Bundle und lohnt nur im Arbeitsbereich, nicht
  // in der eingebetteten Vorschau der Dokumentenablage.
  const useGenOffice =
    editable &&
    !compact &&
    !genofficeFailed &&
    genoffice.state === "ready" &&
    (canEdit || genoffice.support === "view");

  // Während die Verfügbarkeit noch offen ist, keinen Simplave-Editor zeigen.
  // Sonst sieht man zuerst die alte Excel-/PowerPoint-Oberfläche und erst
  // danach GenOffice — genau die Meldung, die auf dem Server auffiel.
  if (editable && !compact && !genofficeFailed && genoffice.state === "loading") {
    return (
      <p className="flex h-full items-center justify-center p-6 text-sm text-[var(--shell-text-secondary)]">
        {t("office.loading")}
      </p>
    );
  }

  if (useGenOffice && genoffice.state === "ready") {
    return (
      <div className="flex h-full min-h-0 flex-col">
        {genoffice.support === "view" ? (
          <p className="shrink-0 border-b border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-3 py-1.5 text-xs text-[var(--shell-text-secondary)]">
            {t("office.genoffice.viewOnly")}
          </p>
        ) : null}
        <div className="min-h-0 flex-1">
          <GenOfficeEditor
            key={`${genoffice.app}:${fileName}:${bytes.byteLength}`}
            app={genoffice.app}
            bytes={bytes}
            fileName={fileName}
            isNewDocument={isNewDocument}
            readOnly={genoffice.support === "view"}
            editorRef={editorRef}
            onUnavailable={() => setGenofficeFailed(true)}
            onAdoptFile={onAdoptFile}
          />
        </div>
      </div>
    );
  }

  if (canEdit && (kind === "docx" || kind === "doc")) {
    return <OfficeWordEditor bytes={bytes} mode="docx" editorRef={editorRef} />;
  }
  if (canEdit && (kind === "xlsx" || kind === "xls" || kind === "csv")) {
    return (
      <OfficeSheetEditor
        bytes={bytes}
        kind={kind === "csv" ? "csv" : kind === "xls" ? "xls" : "xlsx"}
        editorRef={editorRef}
      />
    );
  }
  if (canEdit && (kind === "pptx" || kind === "ppt")) {
    return <OfficeSlidesEditor bytes={bytes} editorRef={editorRef} />;
  }
  if (canEdit && (kind === "text" || kind === "markdown")) {
    return <OfficeWordEditor bytes={bytes} mode={kind} editorRef={editorRef} />;
  }

  return (
    <>
      <StaticBytesApi bytes={bytes} editorRef={editorRef} />
      {kind === "pdf" ? <OfficePdfViewer bytes={bytes} compact={compact} zoomScale={zoomScale} /> : null}
      {kind === "docx" || kind === "doc" ? <OfficeDocxViewer bytes={bytes} zoomScale={zoomScale} /> : null}
      {kind === "xlsx" || kind === "xls" || kind === "csv" ? (
        <OfficeXlsxViewer
          bytes={bytes}
          kind={kind === "csv" ? "csv" : kind === "xls" ? "xls" : "xlsx"}
          zoomScale={zoomScale}
        />
      ) : null}
      {kind === "pptx" || kind === "ppt" ? <OfficePptxViewer bytes={bytes} zoomScale={zoomScale} /> : null}
      {kind === "image" ? (
        <OfficeImageViewer bytes={bytes} mimeType={mimeType} fileName={fileName} zoomScale={zoomScale} />
      ) : null}
      {kind === "text" || kind === "markdown" ? (
        <OfficeTextViewer bytes={bytes} kind={kind} zoomScale={zoomScale} />
      ) : null}
      {kind === "unknown" ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("office.unsupported")}</p>
          <p className="text-xs text-[var(--shell-text-muted)]">{fileName}</p>
        </div>
      ) : null}
    </>
  );
}

function StaticBytesApi({
  bytes,
  editorRef,
}: {
  bytes: ArrayBuffer;
  editorRef?: Ref<OfficeEditorApi | null>;
}) {
  useImperativeHandle(editorRef, () => ({
    getBytes: async () => bytes,
  }));
  return null;
}
