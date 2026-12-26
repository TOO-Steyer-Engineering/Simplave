"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, FileUp, MousePointer2, Pencil, SquareDashed, Trash2 } from "lucide-react";

import { updateTradePhaseStatus } from "@/app/(main)/dashboard/projects/[projectId]/site-log/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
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
import type { SiteLogPhaseStatus } from "@/lib/projects/site-log-phase-progress";
import { isRenderablePlanKind } from "@/lib/projects/site-log-types";
import {
  clampPin,
  dedupePlanItems,
  groupPlanRooms,
  nextPhaseStatus,
  planTrades,
  progressPercent,
  roomCenter,
  roomProgress,
  roomTone,
  type PlanPin,
  type PlanRoom,
  type RoomTone,
  type RoomTrade,
} from "@/lib/site-field/site-plan-rooms";
import type { SitePlanData, SitePlanItem } from "@/lib/site-field/site-plan-types";
import { appToast } from "@/lib/ui/app-toast";
import { cn } from "@/lib/utils";

import { SiteQuickCapture, type SiteQuickPlace } from "../SiteQuickCapture";
import { createPlanRoom, deletePlanRoom, deleteSitePlan, setPlanPageCount, updatePlanRoom } from "../plan-actions";
import { SitePlanCanvas } from "./SitePlanCanvas";
import { SitePlanRoomForm, type SitePlanRoomFormSubmit } from "./SitePlanRoomForm";
import { SitePlanRoomPanel } from "./SitePlanRoomPanel";

type Interaction =
  | { type: "draw"; start: { x: number; y: number }; current: PlanGeometry }
  | { type: "move"; key: string; origin: PlanGeometry; start: { x: number; y: number }; current: PlanGeometry }
  | {
      type: "resize";
      key: string;
      handle: ResizeHandle;
      origin: PlanGeometry;
      start: { x: number; y: number };
      current: PlanGeometry;
    };

/** Weiß offen, hell getönt läuft, satt getönt fertig, in der Firmenfarbe. */
const TONE_CLASS: Record<RoomTone, string> = {
  none: "border border-dashed border-[var(--shell-border-strong)] bg-transparent text-[var(--shell-text-muted)]",
  open: "border border-[color-mix(in_srgb,var(--theme-brand-primary)_45%,transparent)] bg-white/80 text-[#1f2933]",
  progress:
    "border border-[color-mix(in_srgb,var(--theme-brand-primary)_60%,transparent)] bg-[color-mix(in_srgb,var(--theme-brand-primary)_28%,transparent)] text-[#1f2933]",
  done: "border border-[var(--theme-brand-primary)] bg-[color-mix(in_srgb,var(--theme-brand-primary)_72%,transparent)] text-white",
};

const LEGEND: { tone: RoomTone; label: string }[] = [
  { tone: "open", label: "sitePlan.status.open" },
  { tone: "progress", label: "sitePlan.status.in_progress" },
  { tone: "done", label: "sitePlan.status.done" },
];

function geometryStyle(g: PlanGeometry): React.CSSProperties {
  return { left: `${g.x}%`, top: `${g.y}%`, width: `${g.w}%`, height: `${g.h}%` };
}

export function SitePlanBoard({
  projectId,
  data,
  canCapture,
  intlLocale,
  timezone,
}: {
  projectId: string;
  data: SitePlanData;
  canCapture: boolean;
  intlLocale: string;
  timezone: string;
}) {
  const t = useT();
  const router = useRouter();
  // Unter md (768 px) unten als Blatt, darüber rechts neben dem Plan; nie beides zugleich.
  const isPhone = useIsMobile();
  const surfaceRef = React.useRef<HTMLDivElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const uploadMode = React.useRef<"new" | "replace">("new");
  const interactionRef = React.useRef<Interaction | null>(null);

  const firstPlan = data.plans.find((p) => isRenderablePlanKind(p.kind)) ?? data.plans[0] ?? null;
  const [planId, setPlanId] = React.useState<string | null>(firstPlan?.id ?? null);
  const plan = data.plans.find((p) => p.id === planId) ?? firstPlan;
  const [page, setPage] = React.useState(1);
  const [pageCounts, setPageCounts] = React.useState<Record<string, number>>({});
  const [tradeFilter, setTradeFilter] = React.useState<string | null>(null);
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  const [focusSectionId, setFocusSectionId] = React.useState<string | null>(null);
  const [lastPin, setLastPin] = React.useState<PlanPin | null>(null);
  const [overrides, setOverrides] = React.useState<Map<string, SiteLogPhaseStatus>>(new Map());
  const [editMode, setEditMode] = React.useState(false);
  const [tool, setTool] = React.useState<"select" | "draw">("select");
  const [draft, setDraft] = React.useState<PlanGeometry | null>(null);
  const [interaction, setInteractionState] = React.useState<Interaction | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [confirmPlanDelete, setConfirmPlanDelete] = React.useState(false);
  const [capture, setCapture] = React.useState<{ action: "note" | "task"; place: SiteQuickPlace } | null>(null);

  // Frische Serverdaten ersetzen die vorläufigen Phasenstände.
  React.useEffect(() => setOverrides(new Map()), [data.phases]);

  const pageCount = plan ? (pageCounts[plan.id] ?? plan.pageCount) : 1;

  const phases = React.useMemo(
    () => data.phases.map((p) => (overrides.has(p.id) ? { ...p, status: overrides.get(p.id)! } : p)),
    [data.phases, overrides],
  );
  const allRooms = React.useMemo(() => groupPlanRooms(data.sections, phases), [data.sections, phases]);
  const rooms = React.useMemo(
    () => allRooms.filter((room) => room.planId === plan?.id && room.page === page),
    [allRooms, plan?.id, page],
  );
  const trades = React.useMemo(() => planTrades(allRooms.filter((r) => r.planId === plan?.id)), [allRooms, plan?.id]);
  const selectedRoom = rooms.find((room) => room.key === selectedKey) ?? null;

  const sectionToRoom = React.useMemo(() => {
    const map = new Map<string, PlanRoom>();
    for (const room of rooms) for (const id of room.sectionIds) map.set(id, room);
    return map;
  }, [rooms]);

  // Einträge und Aufgaben dieser Seite, in zeitlicher Reihenfolge nummeriert.
  const pageItems = React.useMemo(
    () => dedupePlanItems(data.items.filter((item) => sectionToRoom.has(item.sectionId))),
    [data.items, sectionToRoom],
  );
  const itemNumbers = React.useMemo(() => {
    const map = new Map<string, number>();
    [...pageItems]
      .sort((a, b) => a.at.localeCompare(b.at))
      .forEach((item, index) => map.set(`${item.kind}:${item.id}`, index + 1));
    return map;
  }, [pageItems]);

  const dayFormat = React.useMemo(
    () => new Intl.DateTimeFormat(intlLocale, { day: "2-digit", month: "2-digit", timeZone: timezone }),
    [intlLocale, timezone],
  );
  const timeFormat = React.useMemo(
    () => new Intl.DateTimeFormat(intlLocale, { hour: "2-digit", minute: "2-digit", timeZone: timezone }),
    [intlLocale, timezone],
  );
  const formatDay = React.useCallback(
    (iso: string) => {
      const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
      return Number.isNaN(d.getTime()) ? iso : dayFormat.format(d);
    },
    [dayFormat],
  );
  const formatTime = React.useCallback(
    (iso: string) => {
      const d = new Date(iso);
      return Number.isNaN(d.getTime()) ? "" : `${dayFormat.format(d)} ${timeFormat.format(d)}`;
    },
    [dayFormat, timeFormat],
  );

  const onPageCount = React.useCallback(
    (count: number) => {
      if (!plan) return;
      setPageCounts((prev) => (prev[plan.id] === count ? prev : { ...prev, [plan.id]: count }));
      if (count !== plan.pageCount && data.canManagePlan) void setPlanPageCount(projectId, plan.id, count);
    },
    [plan, data.canManagePlan, projectId],
  );

  function selectRoom(room: PlanRoom | null, pin: PlanPin | null = null) {
    setSelectedKey(room?.key ?? null);
    setFocusSectionId(null);
    setLastPin(room ? pin : null);
    setDraft(null);
  }

  function phaseStatus(id: string, fallback: SiteLogPhaseStatus) {
    return overrides.get(id) ?? fallback;
  }

  async function togglePhase(id: string, current: SiteLogPhaseStatus) {
    if (!data.canWritePhases) return;
    const next = nextPhaseStatus(current);
    setOverrides((prev) => new Map(prev).set(id, next));
    try {
      await updateTradePhaseStatus(projectId, id, next);
      router.refresh();
    } catch {
      setOverrides((prev) => {
        const copy = new Map(prev);
        copy.delete(id);
        return copy;
      });
      appToast.error(t("sitePlan.errors.phaseFailed"));
    }
  }

  function openCapture(action: "note" | "task", trade: RoomTrade | null) {
    if (!selectedRoom) return;
    const target = trade ?? selectedRoom.trades[0];
    if (!target) return;
    const pin = lastPin && lastPin.page === page ? lastPin : roomCenter(selectedRoom);
    setCapture({
      action,
      place: {
        sectionId: target.sectionId,
        pin,
        label: [selectedRoom.name, target.trade].filter(Boolean).join(" · "),
      },
    });
  }

  // ---- Einrichten: Räume aufziehen, verschieben, Größe ändern ----

  const setInteraction = React.useCallback((next: Interaction | null) => {
    interactionRef.current = next;
    setInteractionState(next);
  }, []);

  const finishInteraction = React.useCallback(
    async (state: Interaction) => {
      if (state.type === "draw") {
        if (state.current.w >= MIN_SECTION_PCT && state.current.h >= MIN_SECTION_PCT) {
          setSelectedKey(null);
          setDraft(state.current);
          setTool("select");
        }
        return;
      }
      const room = rooms.find((r) => r.key === state.key);
      const g = state.current;
      if (!room || (g.x === state.origin.x && g.y === state.origin.y && g.w === state.origin.w && g.h === state.origin.h)) {
        return;
      }
      const res = await updatePlanRoom(projectId, { sectionIds: room.sectionIds, geometry: g });
      if (!res.ok) appToast.error(t(res.error));
      router.refresh();
    },
    [rooms, projectId, router, t],
  );

  const startPointerTracking = React.useCallback(() => {
    function onMove(e: PointerEvent) {
      const prev = interactionRef.current;
      const rect = surfaceRef.current?.getBoundingClientRect();
      if (!prev || !rect) return;
      const pt = clientToPercent(e.clientX, e.clientY, rect);
      if (prev.type === "draw") {
        setInteraction({ ...prev, current: rectFromCorners(prev.start.x, prev.start.y, pt.x, pt.y) });
      } else {
        const dx = pt.x - prev.start.x;
        const dy = pt.y - prev.start.y;
        setInteraction(
          prev.type === "move"
            ? { ...prev, current: applyMove(prev.origin, dx, dy) }
            : { ...prev, current: applyResize(prev.origin, prev.handle, dx, dy) },
        );
      }
    }
    function onUp() {
      const prev = interactionRef.current;
      if (prev) void finishInteraction(prev);
      setInteraction(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }, [finishInteraction, setInteraction]);

  function pointAt(e: React.PointerEvent | React.MouseEvent) {
    const rect = surfaceRef.current?.getBoundingClientRect();
    return rect ? clientToPercent(e.clientX, e.clientY, rect) : null;
  }

  function onSurfacePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!editMode || tool !== "draw") return;
    if ((e.target as HTMLElement).closest("[data-site-plan-room-box]")) return;
    const pt = pointAt(e);
    if (!pt) return;
    e.preventDefault();
    setInteraction({ type: "draw", start: pt, current: rectFromCorners(pt.x, pt.y, pt.x, pt.y) });
    startPointerTracking();
  }

  function onRoomPointerDown(e: React.PointerEvent, room: PlanRoom) {
    if (!editMode || tool !== "select") return;
    const pt = pointAt(e);
    if (!pt) return;
    e.preventDefault();
    e.stopPropagation();
    setSelectedKey(room.key);
    setDraft(null);
    setInteraction({ type: "move", key: room.key, origin: room.geometry, start: pt, current: room.geometry });
    startPointerTracking();
  }

  function onHandlePointerDown(e: React.PointerEvent, room: PlanRoom, handle: ResizeHandle) {
    const pt = pointAt(e);
    if (!pt) return;
    e.preventDefault();
    e.stopPropagation();
    setInteraction({ type: "resize", key: room.key, handle, origin: room.geometry, start: pt, current: room.geometry });
    startPointerTracking();
  }

  function onSurfaceClick(e: React.MouseEvent<HTMLDivElement>) {
    if (editMode) return;
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-site-plan-room-box]");
    if (!target) {
      selectRoom(null);
      return;
    }
    const room = rooms.find((r) => r.key === target.dataset.roomKey) ?? null;
    const pt = pointAt(e);
    selectRoom(room, pt ? clampPin({ x: pt.x, y: pt.y, page }) : null);
  }

  async function submitForm(value: SitePlanRoomFormSubmit) {
    if (!plan) return;
    setSaving(true);
    try {
      const res =
        value.mode === "create" && draft
          ? await createPlanRoom(projectId, { planId: plan.id, page, geometry: draft, name: value.name, trades: value.trades })
          : value.mode === "edit" && selectedRoom
            ? await updatePlanRoom(projectId, {
                sectionIds: selectedRoom.sectionIds,
                name: value.name,
                contractors: value.contractors,
                addTrades: value.addTrades,
                removeSectionIds: value.removeSectionIds,
              })
            : { ok: false as const, error: "sitePlan.errors.failed" };
      if (!res.ok) {
        appToast.error(t(res.error));
        return;
      }
      appToast.success(t(value.mode === "create" ? "sitePlan.form.created" : "sitePlan.form.saved"));
      setDraft(null);
      if (value.mode === "create") setSelectedKey(null);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function removeRoom() {
    if (!selectedRoom) return;
    setSaving(true);
    const res = await deletePlanRoom(projectId, selectedRoom.sectionIds);
    setSaving(false);
    setConfirmDelete(false);
    if (!res.ok) {
      appToast.error(t(res.error));
      return;
    }
    selectRoom(null);
    router.refresh();
  }

  async function removePlan() {
    if (!plan) return;
    setSaving(true);
    const res = await deleteSitePlan(projectId, plan.id);
    setSaving(false);
    setConfirmPlanDelete(false);
    if (!res.ok) {
      appToast.error(t(res.error));
      return;
    }
    appToast.success(t("sitePlan.planDeleted"));
    setPlanId(data.plans.find((p) => p.id !== plan.id)?.id ?? null);
    setPage(1);
    setEditMode(false);
    selectRoom(null);
    router.refresh();
  }

  async function uploadPlan(file: File) {
    setUploading(true);
    try {
      const body = new FormData();
      body.set("file", file);
      if (uploadMode.current === "replace" && plan) body.set("replacePlanId", plan.id);
      const res = await fetch(`/dashboard/projects/${projectId}/site-log/plans/upload`, { method: "POST", body });
      const json = (await res.json().catch(() => null)) as { error?: string; plan?: { id: string } } | null;
      if (!res.ok) {
        appToast.error(json?.error ?? t("sitePlan.errors.uploadFailed"));
        return;
      }
      appToast.success(t(uploadMode.current === "replace" ? "sitePlan.indexUploaded" : "sitePlan.planUploaded"));
      if (json?.plan?.id) setPlanId(json.plan.id);
      setPage(1);
      router.refresh();
    } finally {
      setUploading(false);
    }
  }

  function chooseUpload(mode: "new" | "replace") {
    uploadMode.current = mode;
    fileRef.current?.click();
  }

  const uploadInput = (
    <input
      ref={fileRef}
      type="file"
      accept=".pdf,.png,.jpg,.jpeg,.webp,.dwg,.dxf,.dgn,application/pdf,image/*"
      className="hidden"
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) void uploadPlan(file);
      }}
    />
  );

  if (!plan) {
    return (
      <div className="flex flex-col items-start gap-3 p-4" data-site-plan-empty>
        {uploadInput}
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("sitePlan.noPlans")}</p>
        {data.canManagePlan ? (
          <Button disabled={uploading} onClick={() => chooseUpload("new")}>
            <FilePlus2 className="size-4" strokeWidth={1.5} aria-hidden />
            {t("sitePlan.uploadPlan")}
          </Button>
        ) : null}
      </div>
    );
  }

  const renderable = isRenderablePlanKind(plan.kind);
  const roomItems = (room: PlanRoom): SitePlanItem[] =>
    pageItems.filter((item) => room.sectionIds.includes(item.sectionId));
  const showForm = editMode && (draft !== null || selectedRoom !== null);
  const sheetOpen = showForm || (!editMode && selectedRoom !== null);

  const sidePanel = showForm ? (
    <SitePlanRoomForm
      key={draft ? "new" : selectedRoom?.key}
      room={draft ? null : selectedRoom}
      templates={data.templates}
      saving={saving}
      onSubmit={(value) => void submitForm(value)}
      onDelete={() => setConfirmDelete(true)}
      onCancel={() => selectRoom(null)}
    />
  ) : selectedRoom && !editMode ? (
    <SitePlanRoomPanel
      room={selectedRoom}
      tradeFilter={tradeFilter}
      focusSectionId={focusSectionId}
      onFocusSection={setFocusSectionId}
      phaseStatus={phaseStatus}
      canWritePhases={data.canWritePhases}
      onTogglePhase={(id, status) => void togglePhase(id, status)}
      items={roomItems(selectedRoom)}
      itemNumbers={itemNumbers}
      formatDay={formatDay}
      formatTime={formatTime}
      canCapture={canCapture}
      onCapture={openCapture}
      onClose={() => selectRoom(null)}
    />
  ) : (
    <p className="text-sm text-[var(--shell-text-secondary)]">
      {editMode ? t("sitePlan.editHint") : rooms.length > 0 ? t("sitePlan.tapRoom") : t("sitePlan.noRooms")}
    </p>
  );

  return (
    <div data-site-plan className="flex h-full min-h-0 flex-col">
      {uploadInput}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--shell-border-subtle)] px-3 py-2">
        <div className="min-w-0 flex-1">
          {data.plans.length > 1 ? (
            <select
              value={plan.id}
              aria-label={t("sitePlan.choosePlan")}
              onChange={(e) => {
                setPlanId(e.target.value);
                setPage(1);
                selectRoom(null);
              }}
              className="h-9 max-w-full rounded-[5px] border border-[var(--input)] bg-[var(--shell-card-bg)] px-2 text-sm font-medium"
            >
              {data.plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          ) : (
            <p className="truncate text-sm font-medium">{plan.name}</p>
          )}
          {plan.updatedAt ? (
            <p className="truncate text-xs text-[var(--shell-text-secondary)]">
              {t("sitePlan.version", { date: formatDay(plan.updatedAt) })}
            </p>
          ) : null}
        </div>
        {pageCount > 1 ? (
          <select
            value={page}
            aria-label={t("sitePlan.page")}
            onChange={(e) => {
              setPage(Number(e.target.value));
              selectRoom(null);
            }}
            className="h-9 rounded-[5px] border border-[var(--input)] bg-[var(--shell-card-bg)] px-2 text-sm"
          >
            {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {t("sitePlan.pageOf", { n: String(n), total: String(pageCount) })}
              </option>
            ))}
          </select>
        ) : null}
        {data.canManagePlan ? (
          editMode ? (
            <div className="flex flex-wrap items-center gap-1.5" data-site-plan-edit-bar>
              <Button
                variant={tool === "select" ? "secondary" : "outline"}
                size="sm"
                aria-pressed={tool === "select"}
                onClick={() => setTool("select")}
              >
                <MousePointer2 className="size-4" strokeWidth={1.5} aria-hidden />
                {t("sitePlan.toolSelect")}
              </Button>
              <Button
                variant={tool === "draw" ? "secondary" : "outline"}
                size="sm"
                aria-pressed={tool === "draw"}
                data-site-plan-draw
                disabled={!renderable}
                onClick={() => {
                  setTool("draw");
                  selectRoom(null);
                }}
              >
                <SquareDashed className="size-4" strokeWidth={1.5} aria-hidden />
                {t("sitePlan.drawRoom")}
              </Button>
              <Button variant="outline" size="sm" disabled={uploading} onClick={() => chooseUpload("replace")}>
                <FileUp className="size-4" strokeWidth={1.5} aria-hidden />
                {t("sitePlan.newIndex")}
              </Button>
              <Button variant="outline" size="sm" disabled={uploading} onClick={() => chooseUpload("new")}>
                <FilePlus2 className="size-4" strokeWidth={1.5} aria-hidden />
                {t("sitePlan.newPlan")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                aria-label={t("sitePlan.deletePlan")}
                title={t("sitePlan.deletePlan")}
                className="text-[var(--status-bad)]"
                disabled={saving}
                onClick={() => setConfirmPlanDelete(true)}
              >
                <Trash2 className="size-4" strokeWidth={1.5} aria-hidden />
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setEditMode(false);
                  setTool("select");
                  selectRoom(null);
                }}
              >
                {t("sitePlan.done")}
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="hidden md:inline-flex"
              data-site-plan-edit
              onClick={() => {
                setEditMode(true);
                selectRoom(null);
              }}
            >
              <Pencil className="size-4" strokeWidth={1.5} aria-hidden />
              {t("sitePlan.edit")}
            </Button>
          )
        ) : null}
      </div>

      {trades.length > 0 && !editMode ? (
        <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-[var(--shell-border-subtle)] px-3 py-2" role="radiogroup" aria-label={t("sitePlan.tradeFilter")}>
          {[null, ...trades].map((trade) => {
            const active = tradeFilter === trade;
            return (
              <button
                key={trade ?? "__all"}
                type="button"
                role="radio"
                aria-checked={active}
                data-site-plan-trade={trade ?? "all"}
                className={cn(
                  "h-8 shrink-0 rounded-[5px] px-3 text-sm whitespace-nowrap",
                  active
                    ? "bg-[var(--theme-tint)] font-semibold text-[var(--theme-ink)]"
                    : "border border-[var(--shell-border-subtle)] text-[var(--shell-text-secondary)]",
                )}
                onClick={() => {
                  setTradeFilter(trade);
                  setFocusSectionId(null);
                }}
              >
                {trade ?? t("sitePlan.allTrades")}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="relative flex min-h-0 flex-1">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          {renderable ? (
            <SitePlanCanvas
              url={plan.signedUrl}
              kind={plan.kind}
              page={page}
              onPageCount={onPageCount}
              touchLocked={editMode && (tool === "draw" || interaction !== null)}
              surfaceRef={surfaceRef}
              onSurfacePointerDown={onSurfacePointerDown}
              onSurfaceClick={onSurfaceClick}
            >
              {rooms.map((room) => {
                const g = interaction && interaction.type !== "draw" && interaction.key === room.key ? interaction.current : room.geometry;
                const progress = roomProgress(room, tradeFilter);
                const tone = roomTone(progress);
                const selected = selectedKey === room.key;
                return (
                  <div
                    key={room.key}
                    data-site-plan-room-box
                    data-room-key={room.key}
                    data-tone={tone}
                    role="button"
                    tabIndex={0}
                    aria-label={`${room.name}, ${progressPercent(progress)} %`}
                    aria-pressed={selected}
                    className={cn(
                      "absolute flex flex-col items-center justify-center overflow-hidden rounded-[2px] text-center leading-tight transition-colors",
                      TONE_CLASS[tone],
                      selected && "outline-2 outline-offset-1 outline-[var(--theme-ink)]",
                      editMode ? (tool === "select" ? "cursor-move" : "pointer-events-none") : "cursor-pointer",
                    )}
                    style={geometryStyle(g)}
                    onPointerDown={(e) => onRoomPointerDown(e, room)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (!editMode) selectRoom(room, null);
                        else setSelectedKey(room.key);
                      }
                    }}
                    onClick={(e) => {
                      if (!editMode) return;
                      e.stopPropagation();
                      setSelectedKey(room.key);
                      setDraft(null);
                    }}
                  >
                    <span className="pointer-events-none max-w-full truncate px-1 text-[clamp(9px,1.4vw,13px)] font-semibold">
                      {room.name}
                    </span>
                    {tone !== "none" ? (
                      <span className="pointer-events-none text-[clamp(9px,1.2vw,12px)] tabular-nums opacity-85">
                        {progressPercent(progress)} %
                      </span>
                    ) : null}
                    {editMode && selected && tool === "select" && !interaction
                      ? RESIZE_HANDLES.map((handle) => (
                          <button
                            key={handle}
                            type="button"
                            aria-label={t("sitePlan.resize")}
                            className="absolute z-10 size-4 rounded-[2px] border-2 border-[var(--theme-ink)] bg-white"
                            style={{ ...handlePosition(handle), cursor: handleCursor(handle) }}
                            onPointerDown={(e) => onHandlePointerDown(e, room, handle)}
                          />
                        ))
                      : null}
                  </div>
                );
              })}
              {!editMode
                ? pageItems.map((item, index, all) => {
                    const room = sectionToRoom.get(item.sectionId);
                    if (!room) return null;
                    const sameSpot = item.pin
                      ? all.slice(0, index).filter((o) => o.pin && o.pin.x === item.pin!.x && o.pin.y === item.pin!.y).length
                      : 0;
                    const pin =
                      item.pin && item.pin.page === page
                        ? { ...item.pin, x: item.pin.x + sameSpot * 1.8 }
                        : (() => {
                            const c = roomCenter(room);
                            return { ...c, x: c.x + ((index % 4) - 1.5) * 2.2, y: c.y + 6 };
                          })();
                    const number = itemNumbers.get(`${item.kind}:${item.id}`);
                    return (
                      <span
                        key={`${item.kind}:${item.id}`}
                        data-site-plan-pin={item.kind}
                        className={cn(
                          "pointer-events-none absolute flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center bg-[var(--theme-ink)] text-[10px] font-semibold text-white shadow ring-2 ring-white",
                          item.kind === "task" ? "rounded-[4px]" : "rounded-full",
                        )}
                        style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                        aria-hidden
                      >
                        {number}
                      </span>
                    );
                  })
                : null}
              {interaction?.type === "draw" || draft ? (
                <div
                  className="pointer-events-none absolute rounded-[2px] border-2 border-dashed border-[var(--theme-ink)] bg-[color-mix(in_srgb,var(--theme-brand-primary)_18%,transparent)]"
                  style={geometryStyle(interaction?.type === "draw" ? interaction.current : (draft as PlanGeometry))}
                />
              ) : null}
            </SitePlanCanvas>
          ) : (
            <div className="space-y-2 p-4">
              <p className="text-sm text-[var(--shell-text-secondary)]">{t("sitePlan.cadOnly")}</p>
              {plan.signedUrl ? (
                <a href={plan.signedUrl} download className="ui-link text-sm">
                  {t("sitePlan.download")}
                </a>
              ) : null}
            </div>
          )}

          {renderable && !editMode ? (
            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[5px] bg-[var(--shell-card-bg)]/90 px-2.5 py-1.5 text-[11px] text-[var(--shell-text-secondary)] shadow-sm">
              {LEGEND.map((entry) => (
                <span key={entry.tone} className="flex items-center gap-1.5">
                  <span className={cn("size-3 rounded-[2px]", TONE_CLASS[entry.tone])} aria-hidden />
                  {t(entry.label)}
                </span>
              ))}
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-full bg-[var(--theme-ink)]" aria-hidden />
                {t("sitePlan.legendPin")}
              </span>
            </div>
          ) : null}
          {renderable && !editMode && rooms.length === 0 ? (
            <p className="pointer-events-none absolute top-3 left-1/2 max-w-[90%] -translate-x-1/2 rounded-[5px] bg-[var(--shell-card-bg)] px-3 py-1.5 text-center text-xs shadow">
              {t("sitePlan.noRooms")}
            </p>
          ) : null}
          {editMode && tool === "draw" ? (
            <p className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-[5px] bg-[var(--shell-card-bg)] px-3 py-1.5 text-xs shadow">
              {t("sitePlan.drawHint")}
            </p>
          ) : null}

          {/* Handy: Raum-Blatt unten */}
          {sheetOpen && isPhone ? (
            <div
              data-site-plan-sheet
              className="absolute inset-x-0 bottom-0 z-20 max-h-[68%] overflow-y-auto rounded-t-[14px] border-t border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-4 pt-2 pb-4 shadow-[0_-8px_24px_rgba(0,0,0,0.12)]"
            >
              <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-[var(--shell-border-strong)]" aria-hidden />
              {sidePanel}
            </div>
          ) : null}
        </div>

        {/* Tablet und Desktop: Raum rechts neben dem Plan */}
        {!isPhone && (sheetOpen || editMode) ? (
          <aside
            data-site-plan-side
            className="w-[320px] shrink-0 overflow-y-auto border-l border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 lg:w-[360px]"
          >
            {sidePanel}
          </aside>
        ) : null}
      </div>

      {capture ? (
        <SiteQuickCapture
          projectId={projectId}
          open
          place={capture.place}
          startAction={capture.action}
          onOpenChange={(open) => {
            if (!open) {
              setCapture(null);
              router.refresh();
            }
          }}
        />
      ) : null}

      <AlertDialog open={confirmPlanDelete} onOpenChange={setConfirmPlanDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("sitePlan.deletePlanTitle", { name: plan.name })}</AlertDialogTitle>
            <AlertDialogDescription>{t("sitePlan.deletePlanDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={saving} onClick={() => void removePlan()}>
              {t("sitePlan.deletePlan")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("sitePlan.form.deleteTitle", { name: selectedRoom?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>{t("sitePlan.form.deleteDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={saving} onClick={() => void removeRoom()}>
              {t("sitePlan.form.deleteRoom")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
