"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Badge } from "@/components/ui/badge";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
import type { CrmLeadRow, CrmOwnerOption, CrmPipelineStage } from "@/lib/crm/types";
import { useLeadCardContextActions } from "@/lib/crm/use-lead-context-actions";
import {
  APP_TABLE_SHELL_SURFACE_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_BG_CLASS,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";
import { PipelineLeadCard } from "./PipelineBoardClient";

type Props = {
  stage: CrmPipelineStage;
  leads: CrmLeadRow[];
  stages: CrmPipelineStage[];
  ownerOptions: CrmOwnerOption[];
  canWrite: boolean;
  fullWidth?: boolean;
  onStage: (leadId: string, stageId: string) => void;
  onOwner: (leadId: string, ownerUserId: string | null) => void;
  onConvertToCustomer: (leadId: string) => void;
  onConvertToOpportunity: (leadId: string) => void;
  onNewInStage: (stageId: string) => void;
  onOpenLead: (lead: CrmLeadRow) => void;
};

export function PipelineColumn({
  stage,
  leads,
  stages,
  ownerOptions,
  canWrite,
  fullWidth = false,
  onStage,
  onOwner,
  onConvertToCustomer,
  onConvertToOpportunity,
  onNewInStage,
  onOpenLead,
}: Props) {
  const t = useT();
  const isMobile = useIsMobile();
  const { setNodeRef, isOver } = useDroppable({ id: stage.id, disabled: isMobile });

  return (
    <div
      ref={setNodeRef}
      role="list"
      className={cn(
        "pipeline-column flex h-full min-h-[16rem] flex-col overflow-hidden",
        fullWidth ? "w-full shrink" : "w-[260px] shrink-0",
        APP_TABLE_SHELL_SURFACE_CLASS,
        isOver && "ring-2 ring-primary/40",
      )}
    >
      <AppContextMenuSurface
        actions={[
          {
            id: "new-in-stage",
            label: t("contextMenu.lead.newInStage"),
            hidden: !canWrite,
            onSelect: () => onNewInStage(stage.id),
          },
        ]}
        render={
          <div
            className={cn(
              "flex shrink-0 items-center justify-between gap-2 border-b border-[var(--shell-border-subtle)] px-3 py-2.5",
              LIST_TABLE_HEADER_BG_CLASS,
            )}
          />
        }
      >
        <span className={cn(LIST_TABLE_HEAD_CLASS, "font-semibold text-[var(--shell-text-primary)]")}>
          {stage.label}
        </span>
        <Badge variant="secondary" className="tabular-nums">
          {leads.length}
        </Badge>
      </AppContextMenuSurface>

      <SortableContext items={leads.map((l) => l.id)} strategy={verticalListSortingStrategy}>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2 [scrollbar-gutter:stable]">
          {leads.length === 0 ? (
            <p className="px-1 py-6 text-center text-xs text-muted-foreground">—</p>
          ) : (
            leads.map((lead) => (
              <SortableLeadCard
                key={lead.id}
                lead={lead}
                stages={stages}
                ownerOptions={ownerOptions}
                canWrite={canWrite}
                disableSort={isMobile}
                onStage={onStage}
                onOwner={onOwner}
                onConvertToCustomer={onConvertToCustomer}
                onConvertToOpportunity={onConvertToOpportunity}
                onOpenLead={onOpenLead}
              />
            ))
          )}
        </div>
      </SortableContext>
    </div>
  );
}

type SortableLeadCardProps = {
  lead: CrmLeadRow;
  stages: CrmPipelineStage[];
  ownerOptions: CrmOwnerOption[];
  canWrite: boolean;
  disableSort?: boolean;
  onStage: (leadId: string, stageId: string) => void;
  onOwner: (leadId: string, ownerUserId: string | null) => void;
  onConvertToCustomer: (leadId: string) => void;
  onConvertToOpportunity: (leadId: string) => void;
  onOpenLead: (lead: CrmLeadRow) => void;
};

function SortableLeadCard({
  lead,
  stages,
  ownerOptions,
  canWrite,
  disableSort = false,
  onStage,
  onOwner,
  onConvertToCustomer,
  onConvertToOpportunity,
  onOpenLead,
}: SortableLeadCardProps) {
  const t = useT();
  const isMobile = useIsMobile();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: lead.id,
    disabled: isMobile,
  });

  const contextActions = useLeadCardContextActions({
    lead,
    stages,
    ownerOptions,
    canWrite,
    // Leads haben in EntityDocumentContext keine eigene Variante (kein
    // customerId-Pflichtfeld) — das Dokumente-Untermenü entfällt hier.
    documentsAction: null,
    t,
    onOpen: () => onOpenLead(lead),
    onStage: (stageId) => onStage(lead.id, stageId),
    onOwner: (ownerUserId) => onOwner(lead.id, ownerUserId),
    onConvertToCustomer: () => onConvertToCustomer(lead.id),
    onConvertToOpportunity: () => onConvertToOpportunity(lead.id),
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const sorting = !(disableSort || isMobile);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...(sorting ? attributes : {})}
      {...(sorting ? listeners : {})}
      className={sorting ? "cursor-grab touch-manipulation active:cursor-grabbing" : "touch-manipulation"}
    >
      <PipelineLeadCard lead={lead} contextActions={contextActions} onOpen={() => onOpenLead(lead)} />
    </div>
  );
}
