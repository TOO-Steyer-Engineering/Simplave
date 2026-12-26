"use client";

import { useEffect, useState } from "react";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { nextOfficeZoom } from "@/lib/office/zoom";
import { OfficeZoomToolbar } from "@/components/office/OfficeZoomToolbar";
import { OfficeZoomGestureLayer } from "@/components/office/office-zoom-gestures";

type SheetView = {
  name: string;
  rows: string[][];
};

type Props = {
  bytes: ArrayBuffer;
  kind?: "xlsx" | "xls" | "csv";
  zoomScale?: number;
};

export function OfficeXlsxViewer({ bytes, kind = "xlsx", zoomScale }: Props) {
  const t = useT();
  const [sheets, setSheets] = useState<SheetView[] | null>(null);
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [internalScale, setInternalScale] = useState(1);
  const scale = zoomScale ?? internalScale;
  const externalZoom = zoomScale != null;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const XLSX = await import("xlsx");
        const wb = XLSX.read(bytes, { type: "array" });
        const names = kind === "csv" ? wb.SheetNames.slice(0, 1) : wb.SheetNames;
        const next = names.map((name) => {
          const sheet = wb.Sheets[name];
          const rows = sheet ? (XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" }) as unknown[][]) : [];
          return {
            name,
            rows: rows.map((row) => row.map((cell) => (cell == null ? "" : String(cell)))),
          };
        });
        if (!cancelled) {
          setSheets(next.length > 0 ? next : [{ name: "Tabelle1", rows: [[""]] }]);
          setActive(0);
        }
      } catch {
        if (!cancelled) setError(t("office.loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bytes, kind, t]);

  if (error) {
    return <p className="p-6 text-sm text-[var(--shell-text-secondary)]">{error}</p>;
  }
  if (!sheets) {
    return <p className="p-6 text-sm text-[var(--shell-text-secondary)]">{t("office.loading")}</p>;
  }

  const sheet = sheets[Math.min(active, sheets.length - 1)];
  const colCount = Math.max(1, ...sheet.rows.map((row) => row.length));

  const table = (
    <div style={{ width: `${scale * 100}%` }}>
      <div
        className="origin-top-left"
        style={{
          width: `${100 / scale}%`,
          transform: `scale(${scale})`,
        }}
      >
        <table className="min-w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="sticky top-0 z-10 w-10 border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-1 py-1 font-medium text-[var(--shell-text-muted)]">
                #
              </th>
              {Array.from({ length: colCount }, (_, i) => (
                <th
                  key={i}
                  className="sticky top-0 z-10 border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-2 py-1 text-left font-medium text-[var(--shell-text-muted)]"
                >
                  {columnLabel(i)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sheet.rows.map((row, r) => (
              <tr key={r}>
                <td className="border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-1 py-1 text-center text-[var(--shell-text-muted)]">
                  {r + 1}
                </td>
                {Array.from({ length: colCount }, (_, c) => (
                  <td
                    key={c}
                    className="border border-[var(--shell-border-subtle)] px-2 py-1 whitespace-pre-wrap text-[var(--shell-text-primary)]"
                  >
                    {row[c] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      {externalZoom ? null : (
        <OfficeZoomToolbar
          scale={scale}
          onZoomIn={() => setInternalScale((current) => nextOfficeZoom(current, 1))}
          onZoomOut={() => setInternalScale((current) => nextOfficeZoom(current, -1))}
        />
      )}
      {sheets.length > 1 ? (
        <div className="flex gap-1 overflow-x-auto border-b border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-2 py-1.5">
          {sheets.map((item, index) => (
            <button
              key={`${item.name}-${index}`}
              type="button"
              onClick={() => setActive(index)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs",
                index === active
                  ? "bg-[var(--nav-link-active-bg)] text-[var(--shell-text-primary)]"
                  : "text-[var(--shell-text-secondary)] hover:bg-[var(--shell-card-bg)]",
              )}
            >
              {t("office.sheetTab", { name: item.name })}
            </button>
          ))}
        </div>
      ) : null}
      {externalZoom ? (
        <div className="min-h-0 flex-1 overflow-auto bg-[var(--shell-card-bg)]">{table}</div>
      ) : (
        <OfficeZoomGestureLayer
          scale={scale}
          onScale={setInternalScale}
          className="min-h-0 flex-1 overflow-auto bg-[var(--shell-card-bg)]"
        >
          {table}
        </OfficeZoomGestureLayer>
      )}
    </div>
  );
}

function columnLabel(index: number): string {
  let n = index;
  let label = "";
  do {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return label;
}
