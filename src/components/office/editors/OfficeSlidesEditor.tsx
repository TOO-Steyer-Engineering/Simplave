"use client";

import { useEffect, useImperativeHandle, useState, type Ref } from "react";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import {
  createPptxFromSlides,
  extractPptxSlides,
  type OfficeSlideData,
  type OfficeSlideLayout,
} from "@/lib/office/serialize";
import { OfficeSlidesToolbar } from "../OfficeEditorToolbar";
import type { OfficeEditorApi } from "../office-editor-api";

type Props = {
  bytes: ArrayBuffer;
  editorRef?: Ref<OfficeEditorApi | null>;
};

function emptySlide(layout: OfficeSlideLayout = "titleBody"): OfficeSlideData {
  return {
    title: "",
    body: "",
    body2: layout === "twoColumn" ? "" : undefined,
    layout,
    titleBold: true,
    titleAlign: layout === "title" ? "center" : "left",
    background: "#ffffff",
  };
}

export function OfficeSlidesEditor({ bytes, editorRef }: Props) {
  const t = useT();
  const [slides, setSlides] = useState<OfficeSlideData[] | null>(null);
  const [active, setActive] = useState(0);
  const [view, setView] = useState<"normal" | "sorter">("normal");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const next = await extractPptxSlides(bytes);
        if (!cancelled) {
          setSlides(next);
          setActive(0);
        }
      } catch {
        if (!cancelled) setError(t("office.loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bytes, t]);

  useImperativeHandle(editorRef, () => ({
    async getBytes() {
      if (!slides) return bytes;
      return createPptxFromSlides(slides);
    },
  }));

  if (error) return <p className="p-6 text-sm text-[var(--shell-text-secondary)]">{error}</p>;
  if (!slides) return <p className="p-6 text-sm text-[var(--shell-text-secondary)]">{t("office.loading")}</p>;

  const current = slides[Math.min(active, slides.length - 1)] ?? emptySlide();

  const updateSlide = (index: number, patch: Partial<OfficeSlideData>) => {
    setSlides((prev) => prev?.map((slide, i) => (i === index ? { ...slide, ...patch } : slide)) ?? prev);
  };

  const addSlide = (layout: OfficeSlideLayout = "titleBody") => {
    setSlides((prev) => {
      const list = [...(prev ?? [])];
      list.splice(active + 1, 0, emptySlide(layout));
      return list;
    });
    setActive((prev) => prev + 1);
  };

  const duplicateSlide = () => {
    setSlides((prev) => {
      if (!prev?.length) return prev;
      const list = [...prev];
      list.splice(active + 1, 0, { ...current });
      return list;
    });
    setActive((prev) => prev + 1);
  };

  const deleteSlide = () => {
    setSlides((prev) => {
      if (!prev || prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== active);
    });
    setActive((prev) => Math.max(0, prev - 1));
  };

  const moveSlide = (delta: number) => {
    setSlides((prev) => {
      if (!prev) return prev;
      const nextIndex = active + delta;
      if (nextIndex < 0 || nextIndex >= prev.length) return prev;
      const list = [...prev];
      const [item] = list.splice(active, 1);
      if (!item) return prev;
      list.splice(nextIndex, 0, item);
      return list;
    });
    setActive((prev) => prev + delta);
  };

  return (
    <div className="flex h-full flex-col">
      <OfficeSlidesToolbar
        slide={current}
        view={view}
        canDelete={slides.length > 1}
        canMoveUp={active > 0}
        canMoveDown={active < slides.length - 1}
        onAddSlide={addSlide}
        onDuplicateSlide={duplicateSlide}
        onDeleteSlide={deleteSlide}
        onMoveUp={() => moveSlide(-1)}
        onMoveDown={() => moveSlide(1)}
        onViewChange={setView}
        onChange={(patch) => updateSlide(active, patch)}
      />
      {view === "sorter" ? (
        <div className="flex-1 overflow-auto bg-[var(--shell-muted-bg)] p-4">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {slides.map((slide, index) => (
              <button
                key={index}
                type="button"
                onClick={() => {
                  setActive(index);
                  setView("normal");
                }}
                className={cn(
                  "text-left",
                  index === active && "ring-2 ring-[var(--theme-brand-primary)] rounded-xl",
                )}
              >
                <SlideCanvas slide={slide} index={index} compact t={t} />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          <aside className="w-36 shrink-0 overflow-auto border-r border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] p-2">
            {slides.map((slide, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setActive(index)}
                className={cn(
                  "mb-2 w-full rounded-lg border border-[var(--shell-border-subtle)] p-0.5",
                  index === active
                    ? "border-[var(--theme-brand-primary)]"
                    : "border-transparent hover:border-[var(--shell-border-subtle)]",
                )}
              >
                <SlideCanvas slide={slide} index={index} compact t={t} />
              </button>
            ))}
          </aside>
          <div className="flex min-w-0 flex-1 flex-col overflow-auto bg-[var(--shell-muted-bg)] p-4">
            <div className="mx-auto w-full max-w-4xl">
              <SlideCanvas
                slide={current}
                index={active}
                t={t}
                onChange={(patch) => updateSlide(active, patch)}
              />
              <label className="mt-3 block text-xs text-[var(--shell-text-muted)]">
                {t("office.toolbar.slideNotes")}
                <textarea
                  value={current.notes ?? ""}
                  onChange={(e) => updateSlide(active, { notes: e.target.value })}
                  placeholder={t("office.toolbar.slideNotesPlaceholder")}
                  rows={3}
                  className="mt-1 w-full resize-none rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-3 py-2 text-sm text-[var(--shell-text-primary)] outline-none"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SlideCanvas({
  slide,
  index,
  compact,
  t,
  onChange,
}: {
  slide: OfficeSlideData;
  index: number;
  compact?: boolean;
  t: (key: string, vars?: Record<string, string | number>) => string;
  onChange?: (patch: Partial<OfficeSlideData>) => void;
}) {
  const layout = slide.layout ?? "titleBody";
  const bg = slide.background ?? "#ffffff";
  const dark = isDark(bg);
  const titleColor = slide.titleColor ?? (dark ? "#f8fafc" : "#111827");
  const bodyColor = slide.bodyColor ?? (dark ? "#e2e8f0" : "#334155");
  const editable = Boolean(onChange) && !compact;

  return (
    <article
      className={cn(
        "aspect-video w-full overflow-hidden rounded-xl border border-[var(--shell-border-subtle)] shadow-sm",
        compact ? "p-2" : "p-8",
      )}
      style={{ background: bg }}
    >
      <p
        className={cn(
          "tracking-wide uppercase",
          compact ? "mb-1 text-[8px]" : "mb-3 text-[10px]",
          dark ? "text-white/50" : "text-[var(--shell-text-muted)]",
        )}
      >
        {t("office.slideLabel", { n: index + 1 })}
      </p>
      {layout !== "blank" ? (
        editable ? (
          <input
            value={slide.title}
            onChange={(e) => onChange?.({ title: e.target.value })}
            placeholder={t("office.toolbar.titlePlaceholder")}
            className="w-full border-0 bg-transparent font-semibold outline-none"
            style={{
              color: titleColor,
              textAlign: slide.titleAlign ?? "left",
              fontSize: compact ? 12 : slide.titleSize ?? 32,
              fontWeight: slide.titleBold === false ? 400 : 650,
              fontStyle: slide.titleItalic ? "italic" : "normal",
            }}
          />
        ) : (
          <p
            className="truncate font-semibold"
            style={{
              color: titleColor,
              textAlign: slide.titleAlign ?? "left",
              fontSize: 11,
            }}
          >
            {slide.title || t("office.untitled")}
          </p>
        )
      ) : null}
      {layout === "titleBody" || layout === "twoColumn" ? (
        <div className={cn("mt-3 grid gap-3", layout === "twoColumn" ? "grid-cols-2" : "grid-cols-1")}>
          {editable ? (
            <textarea
              value={slide.body}
              onChange={(e) => onChange?.({ body: e.target.value })}
              placeholder={t("office.toolbar.bodyPlaceholder")}
              rows={compact ? 2 : 7}
              className="w-full resize-none border-0 bg-transparent outline-none"
              style={{
                color: bodyColor,
                textAlign: slide.bodyAlign ?? "left",
                fontSize: compact ? 10 : slide.bodySize ?? 18,
                fontWeight: slide.bodyBold ? 600 : 400,
                fontStyle: slide.bodyItalic ? "italic" : "normal",
              }}
            />
          ) : (
            <p className="line-clamp-4 text-[10px]" style={{ color: bodyColor }}>
              {slide.body}
            </p>
          )}
          {layout === "twoColumn" ? (
            editable ? (
              <textarea
                value={slide.body2 ?? ""}
                onChange={(e) => onChange?.({ body2: e.target.value })}
                placeholder={t("office.toolbar.secondColumn")}
                rows={7}
                className="w-full resize-none border-0 bg-transparent outline-none"
                style={{
                  color: bodyColor,
                  textAlign: slide.bodyAlign ?? "left",
                  fontSize: slide.bodySize ?? 18,
                }}
              />
            ) : (
              <p className="line-clamp-4 text-[10px]" style={{ color: bodyColor }}>
                {slide.body2}
              </p>
            )
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

function isDark(color: string): boolean {
  const hex = color.replace("#", "");
  if (hex.length < 6) return false;
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 140;
}
