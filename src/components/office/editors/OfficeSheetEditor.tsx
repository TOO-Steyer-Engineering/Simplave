"use client";

import { useEffect, useImperativeHandle, useMemo, useState, type KeyboardEvent, type Ref } from "react";
import { useLocale } from "@/i18n/useT";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import {
  cellAddress,
  columnLabel,
  evaluateCellDisplay,
  isFormula,
  suggestAutoSum,
} from "@/lib/office/sheet-formulas";
import { createCsvFromRows, createSheetFromRows, extractSheetData, type OfficeSheetData } from "@/lib/office/serialize";
import { OfficeSheetToolbar } from "../OfficeEditorToolbar";
import type { OfficeEditorApi } from "../office-editor-api";

type Props = {
  bytes: ArrayBuffer;
  kind?: "xlsx" | "xls" | "csv";
  editorRef?: Ref<OfficeEditorApi | null>;
};

const MIN_ROWS = 25;
const MIN_COLS = 10;

export function OfficeSheetEditor({ bytes, kind = "xlsx", editorRef }: Props) {
  const t = useT();
  const locale = useLocale();
  const decimalComma = locale.startsWith("de");
  const [sheets, setSheets] = useState<OfficeSheetData[] | null>(null);
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState({ r: 0, c: 0 });
  const [editing, setEditing] = useState<{ r: number; c: number } | null>(null);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const next = await extractSheetData(bytes, kind);
        if (!cancelled) {
          setSheets(next.length > 0 ? next : [{ name: "Tabelle1", rows: [[""]] }]);
          setActive(0);
          setSelected({ r: 0, c: 0 });
          setEditing(null);
        }
      } catch {
        if (!cancelled) setError(t("office.loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bytes, kind, t]);

  useImperativeHandle(editorRef, () => ({
    async getBytes() {
      if (!sheets) return bytes;
      if (kind === "csv") return createCsvFromRows(sheets[0]?.rows ?? [[""]]);
      return createSheetFromRows(sheets);
    },
  }));

  const sheet = sheets?.[Math.min(active, (sheets?.length ?? 1) - 1)];
  const colCount = Math.max(MIN_COLS, ...(sheet?.rows.map((row) => row.length) ?? [1]), 1);
  const rowCount = Math.max(MIN_ROWS, sheet?.rows.length ?? 1);

  const rawSelected = sheet ? (sheet.rows[selected.r]?.[selected.c] ?? "") : "";
  const formulaValue = editing && editing.r === selected.r && editing.c === selected.c ? draft : rawSelected;

  const displayRows = useMemo(() => {
    if (!sheet) return [];
    return Array.from({ length: rowCount }, (_, r) =>
      Array.from({ length: colCount }, (_, c) => sheet.rows[r]?.[c] ?? ""),
    );
  }, [sheet, rowCount, colCount]);

  if (error) return <p className="p-6 text-sm text-[var(--shell-text-secondary)]">{error}</p>;
  if (!sheets || !sheet) return <p className="p-6 text-sm text-[var(--shell-text-secondary)]">{t("office.loading")}</p>;

  const commitDraft = (next = draft, move?: { r: number; c: number }) => {
    if (editing) {
      updateCell(editing.r, editing.c, next);
      setEditing(null);
    }
    if (move) {
      setSelected({
        r: Math.max(0, Math.min(rowCount - 1, move.r)),
        c: Math.max(0, Math.min(colCount - 1, move.c)),
      });
    }
  };

  const startEdit = (r: number, c: number, value?: string) => {
    setSelected({ r, c });
    setEditing({ r, c });
    setDraft(value ?? sheet.rows[r]?.[c] ?? "");
  };

  const updateCell = (r: number, c: number, value: string) => {
    setSheets((prev) => {
      if (!prev) return prev;
      return prev.map((item, index) => {
        if (index !== active) return item;
        const width = Math.max(colCount, c + 1);
        const height = Math.max(item.rows.length, r + 1);
        const rows = Array.from({ length: height }, (_, ri) => {
          const next = Array.from({ length: width }, (_, ci) => item.rows[ri]?.[ci] ?? "");
          if (ri === r) next[c] = value;
          return next;
        });
        return { ...item, rows };
      });
    });
  };

  const addRow = () => {
    setSheets((prev) =>
      prev?.map((item, index) => {
        if (index !== active) return item;
        const width = Math.max(colCount, 1);
        const rows = [...item.rows];
        rows.splice(selected.r + 1, 0, Array.from({ length: width }, () => ""));
        return { ...item, rows };
      }) ?? prev,
    );
    setSelected((prev) => ({ ...prev, r: prev.r + 1 }));
  };

  const addColumn = () => {
    setSheets((prev) =>
      prev?.map((item, index) => {
        if (index !== active) return item;
        return {
          ...item,
          rows: item.rows.map((row) => {
            const next = [...row];
            while (next.length < selected.c + 1) next.push("");
            next.splice(selected.c + 1, 0, "");
            return next;
          }),
        };
      }) ?? prev,
    );
    setSelected((prev) => ({ ...prev, c: prev.c + 1 }));
  };

  const deleteRow = () => {
    setSheets((prev) =>
      prev?.map((item, index) => {
        if (index !== active || item.rows.length <= 1) return item;
        const rows = item.rows.filter((_, ri) => ri !== selected.r);
        return { ...item, rows: rows.length > 0 ? rows : [[""]] };
      }) ?? prev,
    );
    setSelected((prev) => ({ ...prev, r: Math.max(0, prev.r - (prev.r > 0 && prev.r >= (sheet.rows.length - 1) ? 1 : 0)) }));
  };

  const deleteColumn = () => {
    setSheets((prev) =>
      prev?.map((item, index) => {
        if (index !== active) return item;
        const width = Math.max(1, ...item.rows.map((row) => row.length));
        if (width <= 1) return item;
        return { ...item, rows: item.rows.map((row) => row.filter((_, ci) => ci !== selected.c)) };
      }) ?? prev,
    );
    setSelected((prev) => ({ ...prev, c: Math.max(0, prev.c - 1) }));
  };

  const applyFormula = (formula: string) => {
    startEdit(selected.r, selected.c, formula);
  };

  const onGridKey = (event: KeyboardEvent<HTMLInputElement>, r: number, c: number) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitDraft(event.currentTarget.value, { r: r + 1, c });
    } else if (event.key === "Tab") {
      event.preventDefault();
      commitDraft(event.currentTarget.value, { r, c: c + (event.shiftKey ? -1 : 1) });
    } else if (event.key === "Escape") {
      event.preventDefault();
      setEditing(null);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <OfficeSheetToolbar
        locale={locale}
        onAddRow={addRow}
        onAddColumn={addColumn}
        onDeleteRow={deleteRow}
        onDeleteColumn={deleteColumn}
        onAutoSum={() => applyFormula(suggestAutoSum(displayRows, selected.r, selected.c, locale))}
        onInsertFunction={applyFormula}
      />
      <div className="flex items-center gap-2 border-b border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-2 py-1">
        <span className="ui-status ui-status--neutral w-14 shrink-0 text-center">
          {cellAddress(selected.r, selected.c)}
        </span>
        <span className="text-xs text-[var(--shell-text-muted)]">fx</span>
        <input
          aria-label={t("office.toolbar.formulaBar")}
          value={formulaValue}
          onFocus={() => startEdit(selected.r, selected.c)}
          onChange={(e) => {
            if (!editing) startEdit(selected.r, selected.c, e.target.value);
            else setDraft(e.target.value);
          }}
          onBlur={(e) => commitDraft(e.target.value)}
          onKeyDown={(e) => onGridKey(e, selected.r, selected.c)}
          className="h-7 min-w-0 flex-1 rounded-lg border border-[var(--shell-border-subtle)] bg-transparent px-2 text-xs text-[var(--shell-text-primary)] outline-none"
        />
      </div>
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
      <div className="flex-1 overflow-auto bg-[var(--shell-card-bg)]">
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
            {displayRows.map((row, r) => (
              <tr key={r}>
                <td className="border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-1 py-1 text-center text-[var(--shell-text-muted)]">
                  {r + 1}
                </td>
                {row.map((raw, c) => {
                  const isEditing = editing?.r === r && editing?.c === c;
                  const isSelected = selected.r === r && selected.c === c;
                  const shown = isEditing
                    ? draft
                    : isFormula(raw)
                      ? evaluateCellDisplay(displayRows, r, c, { decimalComma })
                      : raw;
                  return (
                    <td
                      key={c}
                      className={cn(
                        "border border-[var(--shell-border-subtle)] p-0",
                        isSelected && "ring-2 ring-inset ring-[var(--theme-brand-primary)]",
                      )}
                    >
                      <input
                        value={shown}
                        readOnly={!isEditing}
                        onFocus={() => setSelected({ r, c })}
                        onDoubleClick={() => startEdit(r, c)}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={(e) => {
                          if (editing?.r === r && editing.c === c) commitDraft(e.target.value);
                        }}
                        onKeyDown={(e) => {
                          if (isEditing) {
                            onGridKey(e, r, c);
                            return;
                          }
                          if (e.key === "Enter" || e.key === "F2") {
                            e.preventDefault();
                            startEdit(r, c);
                            return;
                          }
                          if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
                            e.preventDefault();
                            startEdit(r, c, e.key);
                          }
                        }}
                        className={cn(
                          "h-7 w-full min-w-[4.5rem] bg-transparent px-2 text-[var(--shell-text-primary)] outline-none",
                          !isEditing && isFormula(raw) && "text-right",
                        )}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
