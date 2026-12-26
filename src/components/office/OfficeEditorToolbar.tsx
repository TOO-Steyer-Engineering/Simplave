"use client";

import { useEffect, useReducer, useState, type ReactNode } from "react";
import type { Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Columns2,
  Copy,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  IndentDecrease,
  IndentIncrease,
  Italic,
  LayoutTemplate,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  Minus,
  PanelTop,
  Plus,
  Quote,
  Redo2,
  RemoveFormatting,
  Square,
  Strikethrough,
  Table,
  Type,
  Underline,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import type { OfficePageSetup, OfficeWordView } from "@/lib/office/page-setup";
import { FORMULA_FUNCTIONS } from "@/lib/office/sheet-formulas";
import type { OfficeSlideData, OfficeSlideLayout } from "@/lib/office/serialize";
import { cn } from "@/lib/utils";

function useEditorTick(editor: Editor | null) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!editor) return;
    const onTransaction = () => tick();
    editor.on("transaction", onTransaction);
    return () => {
      editor.off("transaction", onTransaction);
    };
  }, [editor]);
}

function ToolButton({
  active,
  disabled,
  label,
  onClick,
  Icon,
}: {
  active?: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  Icon: typeof Bold;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      className={cn("size-8", active && "bg-muted text-foreground")}
      onClick={onClick}
    >
      <Icon className="size-4" />
    </Button>
  );
}

function RibbonGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-0.5 border-r border-[var(--shell-border-subtle)] px-2 py-1 last:border-r-0">
      <div className="flex flex-wrap items-center gap-0.5">{children}</div>
      <span className="px-0.5 text-[10px] leading-none text-[var(--shell-text-muted)]">{label}</span>
    </div>
  );
}

function RibbonTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex gap-1 overflow-x-auto px-2 pt-1 [-webkit-overflow-scrolling:touch]">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={cn(
            "shrink-0 rounded-t-md px-3 py-1 text-xs font-medium",
            value === tab.id
              ? "bg-[var(--shell-card-bg)] text-[var(--shell-text-primary)] shadow-[inset_0_-2px_0_0_var(--theme-brand-primary)]"
              : "text-[var(--shell-text-secondary)] hover:bg-[var(--shell-muted-bg)]",
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function NativeSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="inline-flex items-center gap-1 text-[11px] text-[var(--shell-text-secondary)]">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 max-w-[9rem] rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-1.5 text-xs text-[var(--shell-text-primary)] max-md:text-[16px]"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const TEXT_COLORS = ["#111827", "#6b7280", "#b91c1c", "#c2410c", "#15803d", "#1d4ed8", "#7c3aed"];
const HIGHLIGHTS = ["#fef08a", "#bbf7d0", "#bae6fd", "#fecaca", "#e9d5ff"];
const SLIDE_BACKGROUNDS = ["#ffffff", "#111827", "#1e3a5f", "#14532d", "#7f1d1d", "#f8fafc"];
const FONT_SIZES = ["12px", "14px", "16px", "18px", "20px", "24px", "28px", "36px"];

export function OfficeWordToolbar({
  editor,
  page,
  view,
  onPageChange,
  onViewChange,
}: {
  editor: Editor | null;
  page: OfficePageSetup;
  view: OfficeWordView;
  onPageChange: (patch: Partial<OfficePageSetup>) => void;
  onViewChange: (view: OfficeWordView) => void;
}) {
  const t = useT();
  const [tab, setTab] = useState<"start" | "insert" | "layout" | "view">("start");
  useEditorTick(editor);
  if (!editor) return null;

  return (
    <div className="shrink-0 border-b border-[var(--shell-border-subtle)] bg-[color-mix(in_srgb,var(--shell-card-bg)_94%,var(--shell-border-subtle))]">
      <RibbonTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "start", label: t("office.toolbar.tabStart") },
          { id: "insert", label: t("office.toolbar.tabInsert") },
          { id: "layout", label: t("office.toolbar.tabLayout") },
          { id: "view", label: t("office.toolbar.tabView") },
        ]}
      />
      {tab === "start" ? (
        <div className="flex flex-wrap items-stretch gap-0 px-1 pb-1">
          <RibbonGroup label={t("office.toolbar.groupClipboard")}>
            <ToolButton
              label={t("office.toolbar.undo")}
              disabled={!editor.can().undo()}
              onClick={() => editor.chain().focus().undo().run()}
              Icon={Undo2}
            />
            <ToolButton
              label={t("office.toolbar.redo")}
              disabled={!editor.can().redo()}
              onClick={() => editor.chain().focus().redo().run()}
              Icon={Redo2}
            />
          </RibbonGroup>
          <RibbonGroup label={t("office.toolbar.groupFont")}>
            <ToolButton
              active={editor.isActive("heading", { level: 1 })}
              label={t("office.toolbar.heading1")}
              onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
              Icon={Heading1}
            />
            <ToolButton
              active={editor.isActive("heading", { level: 2 })}
              label={t("office.toolbar.heading2")}
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
              Icon={Heading2}
            />
            <ToolButton
              active={editor.isActive("heading", { level: 3 })}
              label={t("office.toolbar.heading3")}
              onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
              Icon={Heading3}
            />
            <ToolButton
              active={editor.isActive("paragraph")}
              label={t("office.toolbar.paragraph")}
              onClick={() => editor.chain().focus().setParagraph().run()}
              Icon={Type}
            />
            <NativeSelect
              label={t("office.toolbar.fontSize")}
              value={(editor.getAttributes("textStyle").fontSize as string | undefined) ?? "16px"}
              onChange={(size) => editor.chain().focus().setFontSize(size).run()}
              options={FONT_SIZES.map((size) => ({ value: size, label: size.replace("px", "") }))}
            />
            <span className="mx-0.5 h-5 w-px bg-[var(--shell-border-subtle)]" aria-hidden />
            <ToolButton
              active={editor.isActive("bold")}
              label={t("office.toolbar.bold")}
              onClick={() => editor.chain().focus().toggleBold().run()}
              Icon={Bold}
            />
            <ToolButton
              active={editor.isActive("italic")}
              label={t("office.toolbar.italic")}
              onClick={() => editor.chain().focus().toggleItalic().run()}
              Icon={Italic}
            />
            <ToolButton
              active={editor.isActive("underline")}
              label={t("office.toolbar.underline")}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              Icon={Underline}
            />
            <ToolButton
              active={editor.isActive("strike")}
              label={t("office.toolbar.strike")}
              onClick={() => editor.chain().focus().toggleStrike().run()}
              Icon={Strikethrough}
            />
            <label className="ml-0.5 inline-flex size-8 items-center justify-center rounded-md hover:bg-muted" title={t("office.toolbar.textColor")}>
              <span className="sr-only">{t("office.toolbar.textColor")}</span>
              <input
                type="color"
                className="size-5 cursor-pointer border-0 bg-transparent p-0"
                value={(editor.getAttributes("textStyle").color as string | undefined) ?? "#111827"}
                onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
              />
            </label>
            <div className="hidden items-center gap-0.5 sm:flex">
              {TEXT_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  title={t("office.toolbar.textColor")}
                  className="size-3.5 rounded-sm ring-1 ring-black/10"
                  style={{ background: color }}
                  onClick={() => editor.chain().focus().setColor(color).run()}
                />
              ))}
            </div>
            <ToolButton
              active={editor.isActive("highlight")}
              label={t("office.toolbar.highlight")}
              onClick={() => editor.chain().focus().toggleHighlight({ color: HIGHLIGHTS[0] }).run()}
              Icon={Highlighter}
            />
            <div className="hidden items-center gap-0.5 sm:flex">
              {HIGHLIGHTS.map((color) => (
                <button
                  key={color}
                  type="button"
                  title={t("office.toolbar.highlight")}
                  className="size-3.5 rounded-sm ring-1 ring-black/10"
                  style={{ background: color }}
                  onClick={() => editor.chain().focus().toggleHighlight({ color }).run()}
                />
              ))}
            </div>
            <ToolButton
              label={t("office.toolbar.clearFormat")}
              onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
              Icon={RemoveFormatting}
            />
          </RibbonGroup>
          <RibbonGroup label={t("office.toolbar.groupParagraph")}>
            <ToolButton
              active={editor.isActive({ textAlign: "left" })}
              label={t("office.toolbar.alignLeft")}
              onClick={() => editor.chain().focus().setTextAlign("left").run()}
              Icon={AlignLeft}
            />
            <ToolButton
              active={editor.isActive({ textAlign: "center" })}
              label={t("office.toolbar.alignCenter")}
              onClick={() => editor.chain().focus().setTextAlign("center").run()}
              Icon={AlignCenter}
            />
            <ToolButton
              active={editor.isActive({ textAlign: "right" })}
              label={t("office.toolbar.alignRight")}
              onClick={() => editor.chain().focus().setTextAlign("right").run()}
              Icon={AlignRight}
            />
            <ToolButton
              active={editor.isActive({ textAlign: "justify" })}
              label={t("office.toolbar.alignJustify")}
              onClick={() => editor.chain().focus().setTextAlign("justify").run()}
              Icon={AlignJustify}
            />
            <span className="mx-0.5 h-5 w-px bg-[var(--shell-border-subtle)]" aria-hidden />
            <ToolButton
              active={editor.isActive("bulletList")}
              label={t("office.toolbar.bulletList")}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              Icon={List}
            />
            <ToolButton
              active={editor.isActive("orderedList")}
              label={t("office.toolbar.orderedList")}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              Icon={ListOrdered}
            />
            <ToolButton
              label={t("office.toolbar.outdent")}
              onClick={() => editor.chain().focus().liftListItem("listItem").run()}
              Icon={IndentDecrease}
            />
            <ToolButton
              label={t("office.toolbar.indent")}
              onClick={() => editor.chain().focus().sinkListItem("listItem").run()}
              Icon={IndentIncrease}
            />
            <ToolButton
              active={editor.isActive("blockquote")}
              label={t("office.toolbar.quote")}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
              Icon={Quote}
            />
          </RibbonGroup>
        </div>
      ) : null}
      {tab === "insert" ? (
        <div className="flex flex-wrap items-stretch gap-0 px-1 pb-1">
          <RibbonGroup label={t("office.toolbar.groupInsert")}>
            <ToolButton
              label={t("office.toolbar.table")}
              onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
              Icon={Table}
            />
            <ToolButton
              active={editor.isActive("link")}
              label={t("office.toolbar.link")}
              onClick={() => {
                const prev = (editor.getAttributes("link").href as string | undefined) ?? "https://";
                const href = window.prompt(t("office.toolbar.link"), prev);
                if (href === null) return;
                if (!href.trim()) {
                  editor.chain().focus().unsetLink().run();
                  return;
                }
                editor.chain().focus().setLink({ href: href.trim() }).run();
              }}
              Icon={Link2}
            />
            <ToolButton
              label={t("office.toolbar.unlink")}
              disabled={!editor.isActive("link")}
              onClick={() => editor.chain().focus().unsetLink().run()}
              Icon={Link2Off}
            />
            <ToolButton
              label={t("office.toolbar.horizontalRule")}
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
              Icon={Minus}
            />
          </RibbonGroup>
        </div>
      ) : null}
      {tab === "layout" ? (
        <div className="flex flex-wrap items-stretch gap-0 px-1 pb-1">
          <RibbonGroup label={t("office.toolbar.groupPage")}>
            <Button
              type="button"
              variant={page.orientation === "portrait" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => onPageChange({ orientation: "portrait" })}
            >
              {t("office.toolbar.pagePortrait")}
            </Button>
            <Button
              type="button"
              variant={page.orientation === "landscape" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => onPageChange({ orientation: "landscape" })}
            >
              {t("office.toolbar.pageLandscape")}
            </Button>
            <NativeSelect
              label={t("office.toolbar.pageSize")}
              value={page.size}
              onChange={(size) => onPageChange({ size: size as OfficePageSetup["size"] })}
              options={[
                { value: "a4", label: t("office.toolbar.pageA4") },
                { value: "a5", label: t("office.toolbar.pageA5") },
                { value: "letter", label: t("office.toolbar.pageLetter") },
              ]}
            />
          </RibbonGroup>
          <RibbonGroup label={t("office.toolbar.groupPageSetup")}>
            <NativeSelect
              label={t("office.toolbar.groupPageSetup")}
              value={page.margin}
              onChange={(margin) => onPageChange({ margin: margin as OfficePageSetup["margin"] })}
              options={[
                { value: "normal", label: t("office.toolbar.marginNormal") },
                { value: "narrow", label: t("office.toolbar.marginNarrow") },
                { value: "wide", label: t("office.toolbar.marginWide") },
              ]}
            />
          </RibbonGroup>
        </div>
      ) : null}
      {tab === "view" ? (
        <div className="flex flex-wrap items-stretch gap-0 px-1 pb-1">
          <RibbonGroup label={t("office.toolbar.groupView")}>
            <Button
              type="button"
              variant={view === "print" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => onViewChange("print")}
            >
              {t("office.toolbar.viewPrint")}
            </Button>
            <Button
              type="button"
              variant={view === "web" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => onViewChange("web")}
            >
              {t("office.toolbar.viewWeb")}
            </Button>
            <Button
              type="button"
              variant={view === "width" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => onViewChange("width")}
            >
              {t("office.toolbar.viewWidth")}
            </Button>
          </RibbonGroup>
        </div>
      ) : null}
    </div>
  );
}

export function OfficeSheetToolbar({
  locale,
  onAddRow,
  onAddColumn,
  onDeleteRow,
  onDeleteColumn,
  onAutoSum,
  onInsertFunction,
}: {
  locale: string;
  onAddRow: () => void;
  onAddColumn: () => void;
  onDeleteRow?: () => void;
  onDeleteColumn?: () => void;
  onAutoSum: () => void;
  onInsertFunction: (formula: string) => void;
}) {
  const t = useT();
  const [tab, setTab] = useState<"start" | "formulas">("start");
  const german = locale.startsWith("de");

  return (
    <div className="shrink-0 border-b border-[var(--shell-border-subtle)] bg-[color-mix(in_srgb,var(--shell-card-bg)_94%,var(--shell-border-subtle))]">
      <RibbonTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "start", label: t("office.toolbar.tabStart") },
          { id: "formulas", label: t("office.toolbar.tabFormulas") },
        ]}
      />
      {tab === "start" ? (
        <div className="flex flex-wrap items-stretch gap-0 px-1 pb-1">
          <RibbonGroup label={t("office.toolbar.groupCells")}>
            <Button type="button" variant="ghost" size="sm" onClick={onAddRow}>
              {t("office.toolbar.addRow")}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onAddColumn}>
              {t("office.toolbar.addColumn")}
            </Button>
            {onDeleteRow ? (
              <Button type="button" variant="ghost" size="sm" onClick={onDeleteRow}>
                {t("office.toolbar.deleteRow")}
              </Button>
            ) : null}
            {onDeleteColumn ? (
              <Button type="button" variant="ghost" size="sm" onClick={onDeleteColumn}>
                {t("office.toolbar.deleteColumn")}
              </Button>
            ) : null}
          </RibbonGroup>
          <RibbonGroup label={t("office.toolbar.groupFormulas")}>
            <Button type="button" variant="ghost" size="sm" onClick={onAutoSum}>
              {t("office.toolbar.autoSum")}
            </Button>
            <NativeSelect
              label={t("office.toolbar.insertFunction")}
              value=""
              onChange={(id) => {
                const item = FORMULA_FUNCTIONS.find((fn) => fn.id === id);
                if (!item) return;
                const name = german ? item.de : item.en;
                onInsertFunction(`=${name}()`);
              }}
              options={[
                { value: "", label: t("office.toolbar.insertFunction") },
                ...FORMULA_FUNCTIONS.map((fn) => ({
                  value: fn.id,
                  label: german ? fn.de : fn.en,
                })),
              ]}
            />
          </RibbonGroup>
        </div>
      ) : (
        <div className="flex flex-wrap items-stretch gap-0 px-1 pb-1">
          <RibbonGroup label={t("office.toolbar.groupFormulas")}>
            {FORMULA_FUNCTIONS.map((fn) => (
              <Button
                key={fn.id}
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onInsertFunction(`=${german ? fn.de : fn.en}()`)}
              >
                {german ? fn.de : fn.en}
              </Button>
            ))}
          </RibbonGroup>
        </div>
      )}
    </div>
  );
}

export function OfficeSlidesToolbar({
  slide,
  view,
  canDelete,
  canMoveUp,
  canMoveDown,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onMoveUp,
  onMoveDown,
  onViewChange,
  onChange,
}: {
  slide: OfficeSlideData;
  view: "normal" | "sorter";
  canDelete: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onAddSlide: (layout?: OfficeSlideLayout) => void;
  onDuplicateSlide: () => void;
  onDeleteSlide?: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onViewChange: (view: "normal" | "sorter") => void;
  onChange: (patch: Partial<OfficeSlideData>) => void;
}) {
  const t = useT();
  const [tab, setTab] = useState<"start" | "insert" | "design" | "view">("start");
  const layout = slide.layout ?? "titleBody";

  return (
    <div className="shrink-0 border-b border-[var(--shell-border-subtle)] bg-[color-mix(in_srgb,var(--shell-card-bg)_94%,var(--shell-border-subtle))]">
      <RibbonTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "start", label: t("office.toolbar.tabStart") },
          { id: "insert", label: t("office.toolbar.tabInsert") },
          { id: "design", label: t("office.toolbar.tabDesign") },
          { id: "view", label: t("office.toolbar.tabView") },
        ]}
      />
      {tab === "start" ? (
        <div className="flex flex-wrap items-stretch gap-0 px-1 pb-1">
          <RibbonGroup label={t("office.toolbar.groupSlides")}>
            <Button type="button" variant="ghost" size="sm" onClick={() => onAddSlide()}>
              <Plus className="mr-1 size-3.5" />
              {t("office.toolbar.addSlide")}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onDuplicateSlide}>
              <Copy className="mr-1 size-3.5" />
              {t("office.toolbar.duplicateSlide")}
            </Button>
            {onDeleteSlide ? (
              <Button type="button" variant="ghost" size="sm" disabled={!canDelete} onClick={onDeleteSlide}>
                {t("office.toolbar.deleteSlide")}
              </Button>
            ) : null}
            <Button type="button" variant="ghost" size="sm" disabled={!canMoveUp} onClick={onMoveUp}>
              {t("office.toolbar.moveSlideUp")}
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={!canMoveDown} onClick={onMoveDown}>
              {t("office.toolbar.moveSlideDown")}
            </Button>
          </RibbonGroup>
          <RibbonGroup label={t("office.toolbar.groupText")}>
            <ToolButton
              active={slide.titleBold !== false}
              label={t("office.toolbar.bold")}
              onClick={() => onChange({ titleBold: slide.titleBold === false })}
              Icon={Bold}
            />
            <ToolButton
              active={Boolean(slide.titleItalic)}
              label={t("office.toolbar.italic")}
              onClick={() => onChange({ titleItalic: !slide.titleItalic })}
              Icon={Italic}
            />
            <NativeSelect
              label={t("office.toolbar.fontSize")}
              value={String(slide.titleSize ?? 32)}
              onChange={(size) => onChange({ titleSize: Number(size) })}
              options={["24", "28", "32", "40", "48"].map((size) => ({ value: size, label: size }))}
            />
            <label className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted" title={t("office.toolbar.textColor")}>
              <span className="sr-only">{t("office.toolbar.textColor")}</span>
              <input
                type="color"
                className="size-5 cursor-pointer border-0 bg-transparent p-0"
                value={slide.titleColor ?? "#111827"}
                onChange={(e) => onChange({ titleColor: e.target.value })}
              />
            </label>
            <ToolButton
              active={(slide.titleAlign ?? "left") === "left"}
              label={t("office.toolbar.alignLeft")}
              onClick={() => onChange({ titleAlign: "left" })}
              Icon={AlignLeft}
            />
            <ToolButton
              active={slide.titleAlign === "center"}
              label={t("office.toolbar.alignCenter")}
              onClick={() => onChange({ titleAlign: "center" })}
              Icon={AlignCenter}
            />
            <ToolButton
              active={slide.titleAlign === "right"}
              label={t("office.toolbar.alignRight")}
              onClick={() => onChange({ titleAlign: "right" })}
              Icon={AlignRight}
            />
          </RibbonGroup>
          <RibbonGroup label={t("office.toolbar.groupBody")}>
            <ToolButton
              active={Boolean(slide.bodyBold)}
              label={t("office.toolbar.bold")}
              onClick={() => onChange({ bodyBold: !slide.bodyBold })}
              Icon={Bold}
            />
            <ToolButton
              active={Boolean(slide.bodyItalic)}
              label={t("office.toolbar.italic")}
              onClick={() => onChange({ bodyItalic: !slide.bodyItalic })}
              Icon={Italic}
            />
            <NativeSelect
              label={t("office.toolbar.fontSize")}
              value={String(slide.bodySize ?? 18)}
              onChange={(size) => onChange({ bodySize: Number(size) })}
              options={["14", "16", "18", "20", "24"].map((size) => ({ value: size, label: size }))}
            />
            <label className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted" title={t("office.toolbar.textColor")}>
              <span className="sr-only">{t("office.toolbar.textColor")}</span>
              <input
                type="color"
                className="size-5 cursor-pointer border-0 bg-transparent p-0"
                value={slide.bodyColor ?? "#334155"}
                onChange={(e) => onChange({ bodyColor: e.target.value })}
              />
            </label>
            <ToolButton
              active={(slide.bodyAlign ?? "left") === "left"}
              label={t("office.toolbar.alignLeft")}
              onClick={() => onChange({ bodyAlign: "left" })}
              Icon={AlignLeft}
            />
            <ToolButton
              active={slide.bodyAlign === "center"}
              label={t("office.toolbar.alignCenter")}
              onClick={() => onChange({ bodyAlign: "center" })}
              Icon={AlignCenter}
            />
            <ToolButton
              active={slide.bodyAlign === "right"}
              label={t("office.toolbar.alignRight")}
              onClick={() => onChange({ bodyAlign: "right" })}
              Icon={AlignRight}
            />
          </RibbonGroup>
        </div>
      ) : null}
      {tab === "insert" ? (
        <div className="flex flex-wrap items-stretch gap-0 px-1 pb-1">
          <RibbonGroup label={t("office.toolbar.groupLayout")}>
            <Button type="button" variant="ghost" size="sm" onClick={() => onAddSlide("title")}>
              <PanelTop className="mr-1 size-3.5" />
              {t("office.toolbar.slideLayoutTitle")}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => onAddSlide("titleBody")}>
              <LayoutTemplate className="mr-1 size-3.5" />
              {t("office.toolbar.slideLayoutTitleBody")}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => onAddSlide("twoColumn")}>
              <Columns2 className="mr-1 size-3.5" />
              {t("office.toolbar.slideLayoutTwoCol")}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => onAddSlide("blank")}>
              <Square className="mr-1 size-3.5" />
              {t("office.toolbar.slideLayoutBlank")}
            </Button>
          </RibbonGroup>
        </div>
      ) : null}
      {tab === "design" ? (
        <div className="flex flex-wrap items-stretch gap-0 px-1 pb-1">
          <RibbonGroup label={t("office.toolbar.groupLayout")}>
            <NativeSelect
              label={t("office.toolbar.groupLayout")}
              value={layout}
              onChange={(next) => onChange({ layout: next as OfficeSlideLayout })}
              options={[
                { value: "title", label: t("office.toolbar.slideLayoutTitle") },
                { value: "titleBody", label: t("office.toolbar.slideLayoutTitleBody") },
                { value: "twoColumn", label: t("office.toolbar.slideLayoutTwoCol") },
                { value: "blank", label: t("office.toolbar.slideLayoutBlank") },
              ]}
            />
          </RibbonGroup>
          <RibbonGroup label={t("office.toolbar.groupDesign")}>
            <span className="px-1 text-[11px] text-[var(--shell-text-muted)]">{t("office.toolbar.slideBackground")}</span>
            {SLIDE_BACKGROUNDS.map((color) => (
              <button
                key={color}
                type="button"
                title={t("office.toolbar.slideBackground")}
                className={cn(
                  "size-5 rounded-sm ring-1 ring-black/15",
                  (slide.background ?? "#ffffff") === color && "ring-2 ring-[var(--theme-brand-primary)]",
                )}
                style={{ background: color }}
                onClick={() => onChange({ background: color })}
              />
            ))}
            <label className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted">
              <span className="sr-only">{t("office.toolbar.slideBackground")}</span>
              <input
                type="color"
                className="size-5 cursor-pointer border-0 bg-transparent p-0"
                value={slide.background ?? "#ffffff"}
                onChange={(e) => onChange({ background: e.target.value })}
              />
            </label>
          </RibbonGroup>
        </div>
      ) : null}
      {tab === "view" ? (
        <div className="flex flex-wrap items-stretch gap-0 px-1 pb-1">
          <RibbonGroup label={t("office.toolbar.groupView")}>
            <Button
              type="button"
              variant={view === "normal" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => onViewChange("normal")}
            >
              {t("office.toolbar.viewNormal")}
            </Button>
            <Button
              type="button"
              variant={view === "sorter" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => onViewChange("sorter")}
            >
              {t("office.toolbar.viewSorter")}
            </Button>
          </RibbonGroup>
        </div>
      ) : null}
    </div>
  );
}
