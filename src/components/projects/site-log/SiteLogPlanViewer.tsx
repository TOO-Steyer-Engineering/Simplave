"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  MapPin,
  Minimize2,
  MousePointer2,
  Pencil,
  Settings2,
  Trash2,
  BookTemplate,
  Check,
} from "lucide-react";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import type { PlanFileKind } from "@/lib/projects/site-log-types";
import { isRenderablePlanKind } from "@/lib/projects/site-log-types";
import { siteLogSectionLabel } from "@/lib/projects/site-log-section-label";
import {
  applyMove,
  applyResize,
  clientToPercent,
  handleCursor,
  handlePosition,
  MIN_SECTION_PCT,
  rectFromCorners,
  RESIZE_HANDLES,
  type PlanGeometry,
  type ResizeHandle,
} from "@/lib/projects/site-log-plan-geometry";
import {
  groupTemplatesByIndustry,
  sortIndustriesForDisplay,
} from "@/lib/projects/site-log-template-catalog";
import type { SiteLogPhaseRow, SiteLogPhaseStatus } from "@/lib/projects/site-log-phase-progress";
import { SiteLogSectionPhaseIndicator } from "./SiteLogSectionPhaseIndicator";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";

type PlanTemplate = {
  id: string;
  name: string;
  industry: string;
  is_system?: boolean;
  tenant_id?: string | null;
};

type SectionMarker = {
  id: string;
  page: number;
  geometry: PlanGeometry;
  label?: string | null;
  trade?: string | null;
  room?: string | null;
  template_id?: string | null;
};

export type PlanEditorTool = "select" | "draw";

type Props = {
  signedUrl: string | null;
  kind: PlanFileKind;
  mimeType?: string | null;
  sections: SectionMarker[];
  selectedSectionId?: string | null;
  canEdit?: boolean;
  onSelectSection?: (sectionId: string | null) => void;
  onAddSection?: (geometry: PlanGeometry) => void | Promise<void>;
  onUpdateSectionGeometry?: (sectionId: string, geometry: PlanGeometry) => void | Promise<void>;
  onConfigureSection?: (sectionId: string) => void;
  onDeleteSection?: () => void;
  templates?: PlanTemplate[];
  onApplyTemplate?: (sectionId: string, templateId: string) => void | Promise<void>;
  phasesBySectionId?: Record<string, SiteLogPhaseRow[]>;
  canWritePhases?: boolean;
  onPhaseStatusChange?: (phaseId: string, status: SiteLogPhaseStatus) => void;
  /** Handy: Nur-Lese-Ansicht, Plan bildschirmfüllend (ohne Bearbeitungswerkzeuge). */
  quickView?: boolean;
  /** Neue Abschnitte zeichnen sperren (kontrolliert aus der Plan-Leiste). */
  lockNew?: boolean;
  onLockNewChange?: (locked: boolean) => void;
};

type InteractionState =
  | { type: "draw"; start: { x: number; y: number }; current: PlanGeometry }
  | {
      type: "move";
      sectionId: string;
      origin: PlanGeometry;
      start: { x: number; y: number };
      current: PlanGeometry;
    }
  | {
      type: "resize";
      sectionId: string;
      handle: ResizeHandle;
      origin: PlanGeometry;
      start: { x: number; y: number };
      current: PlanGeometry;
    };

function geometryStyle(g: PlanGeometry): React.CSSProperties {
  return {
    left: `${g.x}%`,
    top: `${g.y}%`,
    width: `${g.w}%`,
    height: `${g.h}%`,
  };
}

type PlanDimensions = { width: number; height: number };

function computeQuickViewLayout(
  plan: PlanDimensions,
  viewport: PlanDimensions
): { scale: number; rotate: boolean } {
  if (plan.width <= 0 || plan.height <= 0 || viewport.width <= 0 || viewport.height <= 0) {
    return { scale: 1, rotate: false };
  }
  const planLandscape = plan.width > plan.height;
  const viewportPortrait = viewport.height >= viewport.width;
  const rotate = planLandscape && viewportPortrait;
  const fitWidth = rotate ? plan.height : plan.width;
  const fitHeight = rotate ? plan.width : plan.height;
  const scale = Math.min(viewport.width / fitWidth, viewport.height / fitHeight);
  return { scale: Number.isFinite(scale) && scale > 0 ? scale : 1, rotate };
}

export function SiteLogPlanViewer({
  signedUrl,
  kind,
  sections,
  selectedSectionId,
  canEdit = false,
  onSelectSection,
  onAddSection,
  onUpdateSectionGeometry,
  onConfigureSection,
  onDeleteSection,
  templates = [],
  onApplyTemplate,
  phasesBySectionId = {},
  canWritePhases = false,
  onPhaseStatusChange,
  quickView = false,
  lockNew: lockNewProp,
  onLockNewChange,
}: Props) {
  const t = useT();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const immersiveContentRef = React.useRef<HTMLDivElement>(null);
  const planSurfaceRef = React.useRef<HTMLDivElement>(null);
  const interactionRef = React.useRef<InteractionState | null>(null);
  const [pdfCanvasReady, setPdfCanvasReady] = React.useState(false);
  const [planDimensions, setPlanDimensions] = React.useState<PlanDimensions | null>(null);
  const [viewportSize, setViewportSize] = React.useState<PlanDimensions>({ width: 0, height: 0 });
  const [immersiveOpen, setImmersiveOpen] = React.useState(false);
  const [tool, setTool] = React.useState<PlanEditorTool>(() =>
    sections.length > 0 ? "select" : "draw"
  );
  const [lockNewInternal, setLockNewInternal] = React.useState(() => sections.length > 0);
  const [interaction, setInteraction] = React.useState<InteractionState | null>(null);
  const lockInitializedRef = React.useRef(sections.length > 0);
  const lockNew = lockNewProp ?? lockNewInternal;

  const setLockNew = React.useCallback(
    (locked: boolean) => {
      onLockNewChange?.(locked);
      if (lockNewProp === undefined) {
        setLockNewInternal(locked);
      }
    },
    [lockNewProp, onLockNewChange]
  );

  React.useEffect(() => {
    if (lockNewProp !== undefined || lockInitializedRef.current || sections.length === 0) return;
    lockInitializedRef.current = true;
    setLockNewInternal(true);
    setTool("select");
  }, [lockNewProp, sections.length]);

  const editorEnabled = canEdit && !quickView;

  const setInteractionState = React.useCallback((state: InteractionState | null) => {
    interactionRef.current = state;
    setInteraction(state);
  }, []);

  const effectiveTool = lockNew ? "select" : tool;

  React.useEffect(() => {
    if (!quickView) return;
    const el = immersiveOpen ? immersiveContentRef.current : viewportRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setViewportSize({ width: rect.width, height: rect.height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if (immersiveOpen) {
      window.addEventListener("resize", update);
      window.addEventListener("orientationchange", update);
    }
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, [quickView, immersiveOpen, signedUrl, pdfCanvasReady]);

  React.useEffect(() => {
    if (!immersiveOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setImmersiveOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [immersiveOpen]);

  function handleQuickViewActivate(e: React.MouseEvent | React.PointerEvent) {
    if (!quickView || immersiveOpen) return;
    const target = e.target as HTMLElement;
    if (target.closest("[data-site-log-phase-control]")) return;
    if (target.closest("[data-site-log-phase-panel]")) return;
    if (target.closest("[data-site-log-section]")) return;
    setImmersiveOpen(true);
  }

  const quickViewLayout = React.useMemo(() => {
    if (!quickView || !planDimensions) return null;
    return computeQuickViewLayout(planDimensions, viewportSize);
  }, [quickView, planDimensions, viewportSize]);

  React.useEffect(() => {
    if (kind !== "pdf" || !signedUrl) return;
    setPlanDimensions(null);
    setPdfCanvasReady(false);
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url
        ).toString();
        const loadingTask = pdfjs.getDocument(signedUrl);
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 1.2 });
        const canvas = containerRef.current?.querySelector("canvas");
        if (!canvas || cancelled) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        setPlanDimensions({ width: viewport.width, height: viewport.height });
        await page.render({ canvasContext: ctx, viewport }).promise;
        if (!cancelled) setPdfCanvasReady(true);
      } catch (e) {
        console.error("PDF render failed", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [kind, signedUrl, immersiveOpen, quickView]);

  const getRect = React.useCallback(() => planSurfaceRef.current?.getBoundingClientRect(), []);

  const finishInteraction = React.useCallback(
    async (state: InteractionState) => {
      if (state.type === "draw") {
        if (state.current.w >= MIN_SECTION_PCT && state.current.h >= MIN_SECTION_PCT) {
          await onAddSection?.(state.current);
        }
      } else if (state.type === "move" || state.type === "resize") {
        const changed =
          state.current.x !== state.origin.x ||
          state.current.y !== state.origin.y ||
          state.current.w !== state.origin.w ||
          state.current.h !== state.origin.h;
        if (changed) {
          await onUpdateSectionGeometry?.(state.sectionId, state.current);
        }
      }
    },
    [onAddSection, onUpdateSectionGeometry]
  );

  const attachPointerListeners = React.useCallback(() => {
    function onMove(e: PointerEvent) {
      const prev = interactionRef.current;
      if (!prev) return;
      const rect = getRect();
      if (!rect) return;
      const pt = clientToPercent(e.clientX, e.clientY, rect);

      let next: InteractionState;
      if (prev.type === "draw") {
        next = {
          ...prev,
          current: rectFromCorners(prev.start.x, prev.start.y, pt.x, pt.y),
        };
      } else {
        const dx = pt.x - prev.start.x;
        const dy = pt.y - prev.start.y;
        next =
          prev.type === "move"
            ? { ...prev, current: applyMove(prev.origin, dx, dy) }
            : { ...prev, current: applyResize(prev.origin, prev.handle, dx, dy) };
      }
      setInteractionState(next);
    }

    function onUp() {
      const prev = interactionRef.current;
      if (prev) void finishInteraction(prev);
      setInteractionState(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }, [getRect, finishInteraction, setInteractionState]);

  function startDraw(e: React.PointerEvent) {
    if (!editorEnabled || effectiveTool !== "draw" || !onAddSection) return;
    const rect = getRect();
    if (!rect) return;
    e.preventDefault();
    const pt = clientToPercent(e.clientX, e.clientY, rect);
    setInteractionState({
      type: "draw",
      start: pt,
      current: rectFromCorners(pt.x, pt.y, pt.x, pt.y),
    });
    attachPointerListeners();
  }

  function startMove(e: React.PointerEvent, sectionId: string, geometry: PlanGeometry) {
    if (!editorEnabled || effectiveTool !== "select" || !onUpdateSectionGeometry) return;
    const rect = getRect();
    if (!rect) return;
    e.preventDefault();
    e.stopPropagation();
    onSelectSection?.(sectionId);
    const pt = clientToPercent(e.clientX, e.clientY, rect);
    setInteractionState({
      type: "move",
      sectionId,
      origin: geometry,
      start: pt,
      current: geometry,
    });
    attachPointerListeners();
  }

  function startResize(
    e: React.PointerEvent,
    sectionId: string,
    geometry: PlanGeometry,
    handle: ResizeHandle
  ) {
    if (!editorEnabled || effectiveTool !== "select" || !onUpdateSectionGeometry) return;
    const rect = getRect();
    if (!rect) return;
    e.preventDefault();
    e.stopPropagation();
    const pt = clientToPercent(e.clientX, e.clientY, rect);
    setInteractionState({
      type: "resize",
      sectionId,
      handle,
      origin: geometry,
      start: pt,
      current: geometry,
    });
    attachPointerListeners();
  }

  function resolveGeometry(section: SectionMarker): PlanGeometry {
    if (interaction?.type !== "draw" && interaction?.sectionId === section.id) {
      return interaction.current;
    }
    return section.geometry;
  }

  const selectedSection = sections.find((s) => s.id === selectedSectionId) ?? null;
  const selectedIndex = selectedSection
    ? sections.findIndex((s) => s.id === selectedSection.id)
    : -1;

  const hintKey = lockNew
    ? "projects.siteLog.plan.toolbar.hintLocked"
    : effectiveTool === "draw"
      ? "projects.siteLog.plan.toolbar.hintDraw"
      : "projects.siteLog.plan.toolbar.hintSelect";

  const customTemplates = React.useMemo(
    () => templates.filter((tpl) => !tpl.is_system && tpl.tenant_id),
    [templates],
  );

  const templatesByIndustry = React.useMemo(() => {
    const grouped = groupTemplatesByIndustry(customTemplates);
    return sortIndustriesForDisplay([...grouped.keys()]).map((industry) => ({
      industry,
      items: grouped.get(industry) ?? [],
    }));
  }, [customTemplates]);

  const planSurfaceStyle =
    quickView && quickViewLayout && planDimensions
      ? {
          width: planDimensions.width,
          height: planDimensions.height,
          transform: quickViewLayout.rotate
            ? `rotate(-90deg) scale(${quickViewLayout.scale})`
            : `scale(${quickViewLayout.scale})`,
          transformOrigin: "center center",
        }
      : undefined;

  const planContent = (
    <div
      ref={planSurfaceRef}
      className="relative"
      style={planSurfaceStyle}
      onPointerDown={(e) => {
        const target = e.target as HTMLElement;
        if (e.target !== e.currentTarget && target.dataset.planLayer !== "bg") return;
        onSelectSection?.(null);
        if (effectiveTool === "draw") startDraw(e);
      }}
    >
      {kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={signedUrl ?? undefined}
          alt=""
          data-plan-layer="bg"
          className={cn(
            "block pointer-events-none",
            quickView ? "h-auto w-auto max-w-none" : "h-auto max-w-full"
          )}
          draggable={false}
          onLoad={(e) => {
            const img = e.currentTarget;
            setPlanDimensions({
              width: img.naturalWidth,
              height: img.naturalHeight,
            });
          }}
        />
      ) : (
        <canvas
          data-plan-layer="bg"
          className={cn(
            "block pointer-events-none",
            quickView ? "max-w-none" : "max-w-full",
            !pdfCanvasReady && "min-h-[400px]"
          )}
        />
      )}

      {sections.map((s, index) => {
        const geometry = resolveGeometry(s);
        const selected = selectedSectionId === s.id;
        const label = siteLogSectionLabel(s, t, index);
        const isDragging =
          (interaction?.type === "move" || interaction?.type === "resize") &&
          interaction.sectionId === s.id;

        const sectionBody = (
          <>
            <div
              role="button"
              tabIndex={editorEnabled ? 0 : -1}
              aria-label={t("projects.siteLog.plan.sectionConfig.open", { name: label })}
              className={cn(
                "absolute inset-0 rounded-sm border transition-colors duration-150",
                "border-dashed bg-primary/5",
                quickView && "pointer-events-none",
                editorEnabled && effectiveTool === "select" && "cursor-move",
                selected
                  ? "border-primary bg-primary/10 ring-2 ring-primary/25"
                  : "border-primary/45 hover:border-primary/70 hover:bg-primary/10",
                isDragging && "ring-2 ring-primary/40"
              )}
              onPointerDown={(e) => {
                if (effectiveTool !== "select") return;
                e.stopPropagation();
                onSelectSection?.(s.id);
                startMove(e, s.id, geometry);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onConfigureSection?.(s.id);
              }}
            />

            {editorEnabled && selected && effectiveTool === "select" && !interaction
              ? RESIZE_HANDLES.map((handle) => (
                  <button
                    key={handle}
                    type="button"
                    aria-label={t("projects.siteLog.plan.toolbar.resizeHandle")}
                    className="absolute z-10 size-3 rounded-sm border-2 border-primary bg-background shadow-sm"
                    style={{ ...handlePosition(handle), cursor: handleCursor(handle) }}
                    onPointerDown={(e) => startResize(e, s.id, geometry, handle)}
                  />
                ))
              : null}

            <span
              className={cn(
                "pointer-events-none absolute -top-1 left-0 flex max-w-[160%] -translate-y-full items-center gap-1 rounded-[3px] px-2 py-0.5 text-[11px] font-medium leading-tight shadow-sm",
                selected
                  ? "bg-primary text-primary-foreground"
                  : "bg-background/95 text-foreground ring-1 ring-border/80 backdrop-blur-sm"
              )}
            >
              <MapPin className="size-3 shrink-0 opacity-80" aria-hidden />
              <span className="truncate">{label}</span>
            </span>

            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                  <SiteLogSectionPhaseIndicator
                    className="pointer-events-auto"
                    sectionLabel={label}
                    phases={phasesBySectionId[s.id] ?? []}
                    canWrite={canWritePhases}
                    onPhaseStatusChange={onPhaseStatusChange}
                    elevatedOverlay={quickView}
                    planRotated={Boolean(quickViewLayout?.rotate)}
                  />
            </div>
          </>
        );

        if (!editorEnabled) {
          return (
            <div
              key={s.id}
              data-site-log-section
              className="group/section absolute"
              style={geometryStyle(geometry)}
            >
              {sectionBody}
            </div>
          );
        }

        return (
          <ContextMenu key={s.id}>
            <ContextMenuTrigger
              data-site-log-section
              className="group/section absolute"
              style={geometryStyle(geometry)}
            >
              {sectionBody}
            </ContextMenuTrigger>
            <ContextMenuContent>
              <ContextMenuItem
                onClick={() => {
                  onSelectSection?.(s.id);
                  onConfigureSection?.(s.id);
                }}
              >
                <Settings2 />
                {t("projects.siteLog.plan.toolbar.configure")}
              </ContextMenuItem>
              {customTemplates.length > 0 && onApplyTemplate ? (
                <ContextMenuSub>
                  <ContextMenuSubTrigger>
                    <BookTemplate />
                    {t("projects.siteLog.templates.applyMenu")}
                  </ContextMenuSubTrigger>
                  <ContextMenuSubContent className="max-h-72 overflow-y-auto">
                    {templatesByIndustry.map(({ industry, items }) => (
                      <ContextMenuSub key={industry}>
                        <ContextMenuSubTrigger>
                          {t(`projects.siteLog.templates.industries.${industry}`)}
                        </ContextMenuSubTrigger>
                        <ContextMenuSubContent>
                          {items.map((tpl) => {
                            const active = s.template_id === tpl.id;
                            return (
                              <ContextMenuItem
                                key={tpl.id}
                                onClick={() => {
                                  onSelectSection?.(s.id);
                                  void onApplyTemplate(s.id, tpl.id);
                                }}
                              >
                                {active ? <Check className="text-[var(--theme-link)]" /> : <span className="size-4" />}
                                {tpl.name}
                              </ContextMenuItem>
                            );
                          })}
                        </ContextMenuSubContent>
                      </ContextMenuSub>
                    ))}
                  </ContextMenuSubContent>
                </ContextMenuSub>
              ) : null}
              <ContextMenuSeparator />
              <ContextMenuItem
                variant="destructive"
                onClick={() => {
                  onSelectSection?.(s.id);
                  onDeleteSection?.();
                }}
              >
                <Trash2 />
                {t("projects.siteLog.plan.toolbar.delete")}
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        );
      })}

      {interaction?.type === "draw" ? (
        <div
          className="pointer-events-none absolute rounded-sm border-2 border-dashed border-primary bg-primary/15"
          style={geometryStyle(interaction.current)}
        />
      ) : null}
    </div>
  );

  const immersiveOverlay =
    quickView && immersiveOpen && typeof document !== "undefined"
      ? createPortal(
          <div
            className="fixed inset-0 z-[300] flex flex-col bg-background"
            style={{
              height: "100dvh",
              width: "100dvw",
              maxHeight: "100dvh",
              maxWidth: "100dvw",
            }}
            role="dialog"
            aria-modal="true"
          >
            <div className="flex shrink-0 items-center justify-end border-b bg-background px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setImmersiveOpen(false)}
              >
                <Minimize2 className="size-4" aria-hidden />
                {t("common.dialogExitFullscreen")}
              </Button>
            </div>
            <div
              ref={immersiveContentRef}
              className="flex min-h-0 flex-1 items-center justify-center overflow-hidden px-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)]"
            >
              <div ref={containerRef} className="relative h-full w-full select-none">
                <div ref={viewportRef} className="relative flex h-full w-full items-center justify-center">
                  {planContent}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  if (!signedUrl) {
    return (
      <p className="text-sm text-muted-foreground">{t("projects.siteLog.plan.noPlan")}</p>
    );
  }

  if (!isRenderablePlanKind(kind)) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">{t("projects.siteLog.plan.cadDownloadOnly")}</p>
        <a href={signedUrl} download className="ui-link text-sm">
          {t("projects.siteLog.plan.downloadCad")}
        </a>
      </div>
    );
  }

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col gap-2", quickView && "overflow-hidden")}>
      {editorEnabled ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-lg border bg-muted/20 px-2 py-1.5">
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant={effectiveTool === "select" ? "secondary" : "outline"}
              size="sm"
              onClick={() => setTool("select")}
              aria-pressed={effectiveTool === "select"}
            >
              <MousePointer2 className="size-3.5" />
              <span className="hidden sm:inline">{t("projects.siteLog.plan.toolbar.select")}</span>
            </Button>
            <Button
              type="button"
              variant={effectiveTool === "draw" ? "secondary" : "outline"}
              size="sm"
              disabled={lockNew}
              onClick={() => setTool("draw")}
              aria-pressed={effectiveTool === "draw"}
            >
              <Pencil className="size-3.5" />
              <span className="hidden sm:inline">{t("projects.siteLog.plan.toolbar.draw")}</span>
            </Button>
          </div>

          <Separator orientation="vertical" className="mx-0.5 hidden h-6 sm:block" />

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!selectedSectionId}
            onClick={() => selectedSectionId && onConfigureSection?.(selectedSectionId)}
          >
            <Settings2 className="size-3.5" />
            <span className="hidden sm:inline">{t("projects.siteLog.plan.toolbar.configure")}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!selectedSectionId}
            className="text-destructive hover:text-destructive"
            onClick={() => onDeleteSection?.()}
          >
            <Trash2 className="size-3.5" />
            <span className="hidden sm:inline">{t("projects.siteLog.plan.toolbar.delete")}</span>
          </Button>

          {selectedSection ? (
            <span className="ml-auto truncate text-xs text-muted-foreground">
              {siteLogSectionLabel(selectedSection, t, selectedIndex)}
            </span>
          ) : null}
        </div>
      ) : null}

      {!quickView ? (
        <p className="shrink-0 text-xs text-muted-foreground">{t(hintKey)}</p>
      ) : null}

      {immersiveOverlay}

      {!(quickView && immersiveOpen) ? (
        <div
          ref={containerRef}
          className={cn(
            "relative w-full select-none",
            quickView
              ? "flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border bg-muted/30 shadow-inner"
              : "overflow-auto rounded-lg border bg-muted/30 shadow-inner touch-none",
            editorEnabled && effectiveTool === "draw" && !interaction && "cursor-crosshair"
          )}
          role="presentation"
        >
          <div
            ref={viewportRef}
            className={cn(
              "relative flex items-center justify-center",
              quickView ? "h-full w-full" : "mx-auto w-max max-w-full",
              quickView && "cursor-zoom-in"
            )}
            onClick={handleQuickViewActivate}
          >
            {planContent}
          </div>
        </div>
      ) : null}
    </div>
  );
}
