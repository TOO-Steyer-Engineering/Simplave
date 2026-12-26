"use client";

import { useMemo } from "react";

import type { CrmLeadRow, CrmOwnerOption, CrmPipelineStage } from "@/lib/crm/types";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";

export type LeadContextActionsInput = {
  lead: CrmLeadRow;
  stages: CrmPipelineStage[];
  ownerOptions: CrmOwnerOption[];
  canWrite: boolean;
  /** Fertiges Dokumente-Untermenü, oder null wenn die Rechte fehlen. */
  documentsAction: AppContextMenuAction | null;
  t: (key: string) => string;
  onOpen: () => void;
  onStage: (stageId: string) => void;
  onOwner: (ownerUserId: string | null) => void;
  onConvertToCustomer: () => void;
  onConvertToOpportunity: () => void;
};

export function buildLeadContextActions(input: LeadContextActionsInput): AppContextMenuAction[] {
  const { lead, stages, ownerOptions, canWrite, documentsAction, t } = input;

  const actions: AppContextMenuAction[] = [
    { id: "open", label: t("common.details"), onSelect: input.onOpen },
    {
      id: "stage",
      // Gewonnen und Verloren stecken in dieser Liste: `moveLeadStage` leitet den
      // Status serverseitig aus stage.is_won / stage.is_lost ab.
      label: t("contextMenu.lead.stageGroup"),
      hidden: !canWrite,
      separatorBefore: true,
      children: stages.map((stage) => ({
        id: `stage:${stage.id}`,
        label: stage.label,
        checked: lead.stage_id === stage.id,
        disabled: lead.stage_id === stage.id,
        onSelect: () => input.onStage(stage.id),
      })),
    },
    {
      id: "owner",
      label: t("contextMenu.lead.ownerGroup"),
      hidden: !canWrite,
      // CrmOwnerOption ist snake_case: { user_id, label } — src/lib/crm/types.ts:140
      children: ownerOptions.map((option) => ({
        id: `owner:${option.user_id}`,
        label: option.label,
        checked: lead.owner_user_id === option.user_id,
        disabled: lead.owner_user_id === option.user_id,
        onSelect: () => input.onOwner(option.user_id),
      })),
    },
    {
      id: "convert-customer",
      label: t("crm.leads.convertToCustomer"),
      hidden: !canWrite,
      separatorBefore: true,
      onSelect: input.onConvertToCustomer,
    },
    {
      id: "convert-opportunity",
      label: t("crm.leads.convertToOpportunity"),
      hidden: !canWrite,
      onSelect: input.onConvertToOpportunity,
    },
  ];

  if (documentsAction) {
    actions.push({ ...documentsAction, separatorBefore: true });
  }

  return actions;
}

export function useLeadCardContextActions(input: LeadContextActionsInput): AppContextMenuAction[] {
  // Einzeln destrukturiert statt `input` als Ganzes zu verwenden — sonst leitet
  // der React Compiler eine Abhängigkeit vom gesamten (bei jedem Render neu
  // gebauten) Objekt ab, die nicht zur expliziten Dep-Liste passt.
  const {
    lead,
    stages,
    ownerOptions,
    canWrite,
    documentsAction,
    t,
    onOpen,
    onStage,
    onOwner,
    onConvertToCustomer,
    onConvertToOpportunity,
  } = input;

  return useMemo(
    () =>
      buildLeadContextActions({
        lead,
        stages,
        ownerOptions,
        canWrite,
        documentsAction,
        t,
        onOpen,
        onStage,
        onOwner,
        onConvertToCustomer,
        onConvertToOpportunity,
      }),
    [
      lead,
      stages,
      ownerOptions,
      canWrite,
      documentsAction,
      t,
      onOpen,
      onStage,
      onOwner,
      onConvertToCustomer,
      onConvertToOpportunity,
    ],
  );
}
