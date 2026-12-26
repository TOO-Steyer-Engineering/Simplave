"use client";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  KeyboardSensor,
} from "@dnd-kit/core";
import { ArrowRight, ChevronLeft, ChevronRight, Flame, Kanban, Layers, Sparkles } from "lucide-react";
import type { KeyboardEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { appToast } from "@/lib/ui/app-toast";
import { LeadCreateDialog } from "@/components/crm/LeadCreateDialog";
import { LeadFormDialog } from "@/components/crm/LeadFormDialog";
import { LeadViewDialog } from "@/components/crm/LeadViewDialog";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { Badge } from "@/components/ui/badge";
import { BoardKpiCard } from "@/components/ui/board-kpi-card";
import { Button } from "@/components/ui/button";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { NativeSelect } from "@/components/ui/native-select";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
import type { CrmLeadRow, CrmOwnerOption, CrmPipelineStage } from "@/lib/crm/types";
import { crmLeadToFormInitial } from "@/lib/crm/crm-utils";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";
import {
  OVERVIEW_KPI_STRIP_CLASS,
  OVERVIEW_PANEL_FLUSH_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { cn } from "@/lib/utils";
import { convertLeadToCustomer, convertLeadToOpportunity, moveLeadStage, setLeadOwner } from "../actions";
import { CrmScoreBandBadge } from "../CrmDashboardClient";
import { PipelineColumn } from "./PipelineColumn";

type Props = {
  stages: CrmPipelineStage[];
  leads: CrmLeadRow[];
  canWrite: boolean;
  ownerOptions: CrmOwnerOption[];
  defaultStageId: string;
  defaultOwnerUserId: string;
};

const COLUMN_SCROLL_STEP_PX = 280;

export function PipelineBoardClient({
  stages,
  leads: initialLeads,
  canWrite,
  ownerOptions,
  defaultStageId,
  defaultOwnerUserId,
}: Props) {
  const t = useT();
  const isMobile = useIsMobile();
  const firstStageId = stages[0]?.id ?? "";
  const [stage, setStage] = useState(firstStageId);
  const [leads, setLeads] = useState(initialLeads);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  // Vom Spaltenkopf gesetzt ("Neuer Lead in dieser Stufe") — muss beim Schließen
  // des Dialogs zurückgesetzt werden, sonst erbt der nächste Lead über den
  // normalen "Neu"-Button stillschweigend die zuletzt gewählte Stufe.
  const [newLeadStageId, setNewLeadStageId] = useState<string | null>(null);
  const [viewLead, setViewLead] = useState<CrmLeadRow | null>(null);
  const [editLead, setEditLead] = useState<CrmLeadRow | null>(null);
  const [pending, startTransition] = useTransition();
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: isMobile ? Number.POSITIVE_INFINITY : 6 },
    }),
    useSensor(KeyboardSensor),
  );

  const openLeads = useMemo(() => leads.filter((lead) => lead.status === "open"), [leads]);
  const hotLeadsCount = useMemo(
    () => openLeads.filter((lead) => lead.score_band === "hot" || lead.score_band === "high_close").length,
    [openLeads],
  );

  const leadsByStage = useMemo(() => {
    const map = new Map<string, CrmLeadRow[]>();
    for (const stage of stages) map.set(stage.id, []);
    for (const lead of openLeads) {
      const list = map.get(lead.stage_id) ?? [];
      list.push(lead);
      map.set(lead.stage_id, list);
    }
    return map;
  }, [openLeads, stages]);

  const visibleStages = useMemo(
    () => (isMobile ? stages.filter((pipelineStage) => pipelineStage.id === stage) : stages),
    [isMobile, stage, stages],
  );

  const activeLead = activeId ? leads.find((l) => l.id === activeId) : null;

  useEffect(() => {
    if (!stages.some((pipelineStage) => pipelineStage.id === stage)) {
      setStage(firstStageId);
    }
  }, [firstStageId, stage, stages]);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft < maxScroll - 2);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    updateScrollState();
    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    el.addEventListener("scroll", updateScrollState, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", updateScrollState);
    };
  }, [updateScrollState, stages.length, openLeads.length]);

  function scrollBoard(direction: "left" | "right") {
    const el = scrollRef.current;
    if (!el) return;
    const delta = direction === "left" ? -COLUMN_SCROLL_STEP_PX : COLUMN_SCROLL_STEP_PX;
    el.scrollBy({ left: delta, behavior: "smooth" });
  }

  function onBoardKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollBoard("left");
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollBoard("right");
    }
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  const applyStage = useCallback(
    (leadId: string, stageId: string) => {
      const prev = leads;
      setLeads((rows) => rows.map((l) => (l.id === leadId ? { ...l, stage_id: stageId } : l)));
      startTransition(async () => {
        const result = await moveLeadStage(leadId, stageId);
        if (!result.ok) {
          setLeads(prev);
          appToast.error(t("saveState.feedback.saveFailed"));
        }
      });
    },
    [leads, t],
  );

  const applyOwner = useCallback(
    (leadId: string, ownerUserId: string | null) => {
      const prev = leads;
      setLeads((rows) => rows.map((l) => (l.id === leadId ? { ...l, owner_user_id: ownerUserId } : l)));
      startTransition(async () => {
        const result = await setLeadOwner(leadId, ownerUserId);
        if (!result.ok) {
          setLeads(prev);
          appToast.error(t("saveState.feedback.saveFailed"));
        }
      });
    },
    [leads, t],
  );

  const onConvertToCustomer = useCallback((leadId: string) => {
    // convertLeadToCustomer navigiert per redirect() bei Erfolg wie Fehlschlag —
    // es gibt kein { ok } zu prüfen, analog zur bestehenden <form action>-Nutzung
    // in LeadDetailClient.
    startTransition(() => {
      void convertLeadToCustomer(leadId);
    });
  }, []);

  const onConvertToOpportunity = useCallback((leadId: string) => {
    startTransition(() => {
      void convertLeadToOpportunity(leadId);
    });
  }, []);

  const onNewInStage = useCallback((stageId: string) => {
    setNewLeadStageId(stageId);
    setCreateOpen(true);
  }, []);

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const leadId = String(event.active.id);
    const stageId = event.over ? String(event.over.id) : null;
    if (!stageId || stageId === leadId) return;
    applyStage(leadId, stageId);
  }

  return (
    <ListBrowsePageFrame className="gap-4 max-sm:gap-0">
      <ListBrowsePageHeader
        title={t("crm.pipeline.title")}
        searchValue=""
        onSearchChange={() => undefined}
        showSearch={false}
      />

      {canWrite ? (
        <LeadCreateDialog
          open={createOpen}
          onOpenChange={(open) => {
            setCreateOpen(open);
            if (!open) setNewLeadStageId(null);
          }}
          stages={stages}
          ownerOptions={ownerOptions}
          defaultStageId={newLeadStageId ?? defaultStageId}
          defaultOwnerUserId={defaultOwnerUserId}
        />
      ) : null}

      {!isMobile ? (
        <section className={`${OVERVIEW_KPI_STRIP_CLASS} shrink-0`} aria-labelledby="crm-pipeline-kpi-strip">
          <h2 id="crm-pipeline-kpi-strip" className="text-sm font-semibold text-[var(--shell-text-primary)]">
            {t("crm.pipeline.kpiStripTitle")}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <BoardKpiCard
              label={t("crm.pipeline.kpiOpenLeads")}
              value={String(openLeads.length)}
              icon={Sparkles}
            />
            <BoardKpiCard
              label={t("crm.pipeline.kpiStages")}
              value={String(stages.length)}
              icon={Layers}
            />
            <BoardKpiCard
              label={t("crm.pipeline.kpiHotLeads")}
              value={String(hotLeadsCount)}
              icon={Flame}
              tone={hotLeadsCount > 0 ? "warning" : "default"}
            />
          </div>
        </section>
      ) : null}

      <section className={OVERVIEW_PANEL_FLUSH_CLASS} aria-label={t("crm.pipeline.boardLabel")}>
        {isMobile ? (
          <div
            className="flex shrink-0 border-b border-[var(--shell-border-subtle)] px-3 py-2"
            data-testid="pipeline-stage-switcher"
          >
            <NativeSelect
              aria-label={t("crm.pipeline.kpiStages")}
              value={stage}
              onChange={(event) => setStage(event.target.value || firstStageId)}
              className="w-full"
            >
              {stages.map((pipelineStage) => {
                const stageLeadCount = (leadsByStage.get(pipelineStage.id) ?? []).length;
                return (
                  <option key={pipelineStage.id} value={pipelineStage.id}>
                    {`${pipelineStage.label} (${stageLeadCount})`}
                  </option>
                );
              })}
            </NativeSelect>
          </div>
        ) : (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--shell-border-subtle)] px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <Kanban className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <p className="text-xs text-muted-foreground">{t("crm.pipeline.scrollHint")}</p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={!canScrollLeft}
                onClick={() => scrollBoard("left")}
                aria-label={t("crm.pipeline.scrollLeft")}
              >
                <ChevronLeft className="size-4" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={!canScrollRight}
                onClick={() => scrollBoard("right")}
                aria-label={t("crm.pipeline.scrollRight")}
              >
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        )}

        <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
          <div
            ref={scrollRef}
            tabIndex={isMobile ? undefined : 0}
            role="region"
            aria-label={t("crm.pipeline.boardScrollRegion")}
            onKeyDown={isMobile ? undefined : onBoardKeyDown}
            className={cn(
              "flex min-h-0 flex-1 gap-3 p-3 outline-none",
              isMobile
                ? "flex-col overflow-y-auto overscroll-none"
                : "kanban-board-scroll focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--shell-main-bg)]",
            )}
          >
            {visibleStages.map((pipelineStage) => (
              <PipelineColumn
                key={pipelineStage.id}
                stage={pipelineStage}
                leads={leadsByStage.get(pipelineStage.id) ?? []}
                stages={stages}
                ownerOptions={ownerOptions}
                canWrite={canWrite}
                fullWidth={isMobile}
                onStage={applyStage}
                onOwner={applyOwner}
                onConvertToCustomer={onConvertToCustomer}
                onConvertToOpportunity={onConvertToOpportunity}
                onNewInStage={onNewInStage}
                onOpenLead={setViewLead}
              />
            ))}
          </div>
          <DragOverlay>
            {activeLead ? <PipelineLeadCard lead={activeLead} dragging /> : null}
          </DragOverlay>
        </DndContext>
      </section>

      {pending ? (
        <p className="shrink-0 text-xs text-muted-foreground">{t("common.saving")}</p>
      ) : null}

      <LeadViewDialog
        open={!!viewLead}
        lead={viewLead ? crmLeadToFormInitial(viewLead) : null}
        stages={stages}
        ownerOptions={ownerOptions}
        score={viewLead?.score}
        scoreBand={viewLead?.score_band}
        status={viewLead?.status}
        onClose={() => setViewLead(null)}
        onEdit={() => {
          if (viewLead) {
            setEditLead(viewLead);
            setViewLead(null);
          }
        }}
        canWrite={canWrite}
      />

      <LeadFormDialog
        open={!!editLead}
        initial={editLead ? crmLeadToFormInitial(editLead) : null}
        stages={stages}
        ownerOptions={ownerOptions}
        onClose={() => setEditLead(null)}
      />
    </ListBrowsePageFrame>
  );
}

export function PipelineLeadCard({
  lead,
  dragging = false,
  contextActions,
  onOpen,
}: {
  lead: CrmLeadRow;
  dragging?: boolean;
  contextActions?: AppContextMenuAction[];
  onOpen?: () => void;
}) {
  const t = useT();
  return (
    <AppContextMenuSurface
      actions={contextActions}
      render={
        <div
          className={cn(
            "ui-stat-card space-y-2 p-3 text-sm transition-shadow",
            dragging && "shadow-lg ring-2 ring-primary/30",
            !dragging && "hover:border-[var(--shell-border-strong)]",
          )}
        />
      }
    >
      <div className="truncate font-medium">{lead.company}</div>
      {lead.contact_name ? (
        <div className="truncate text-xs text-muted-foreground">{lead.contact_name}</div>
      ) : null}
      <div className="flex flex-wrap items-center gap-1.5">
        <CrmScoreBandBadge band={lead.score_band} />
        <Badge variant="outline" className="text-[10px]">
          {t(`crm.source.${lead.source}`)}
        </Badge>
        <span className="text-[10px] tabular-nums text-muted-foreground">
          {lead.score} {t("crm.leads.points")}
        </span>
      </div>
      {onOpen ? (
        <button type="button" className="ui-link inline-flex text-xs" onClick={onOpen}>
          {t("common.details")}
          <ArrowRight className="ml-1 size-3 opacity-60" aria-hidden />
        </button>
      ) : null}
    </AppContextMenuSurface>
  );
}
