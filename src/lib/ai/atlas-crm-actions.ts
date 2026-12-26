import type { AtlasBriefingAction } from "@/lib/ai/atlas-follow-up";

export function everydayCrmActions(): AtlasBriefingAction[] {
  return [
    {
      id: "crm-lead-create",
      label: "Lead anlegen",
      followUp: { kind: "open_dialog", label: "Lead anlegen", dialogId: "crm_lead_create" },
    },
    {
      id: "crm-opportunity-create",
      label: "Opportunity anlegen",
      followUp: {
        kind: "open_dialog",
        label: "Opportunity anlegen",
        dialogId: "crm_opportunity_create",
      },
    },
    {
      id: "crm-pipeline-stage",
      label: "Pipeline-Stufe ändern",
      followUp: {
        kind: "open_dialog",
        label: "Pipeline-Stufe ändern",
        dialogId: "crm_pipeline_open",
      },
    },
  ];
}
