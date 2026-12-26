import type { AtlasBriefingAction } from "@/lib/ai/atlas-follow-up";

export function everydayProjectActions(projectName?: string): AtlasBriefingAction[] {
  const project = projectName?.trim();
  return [
    {
      id: "project-create",
      label: "Projekt anlegen",
      followUp: { kind: "open_dialog", label: "Projekt anlegen", dialogId: "project_create" },
    },
    {
      id: "project-offer",
      label: project ? `Angebot für ${project}` : "Angebot aus Projekt",
      followUp: {
        kind: "document_create",
        label: project ? `Angebot für ${project}` : "Angebot aus Projekt",
        documentType: "offer",
        ...(project ? { projectName: project } : {}),
      },
    },
    {
      id: "project-invoice",
      label: project ? `Rechnung für ${project}` : "Rechnung aus Projekt",
      followUp: {
        kind: "document_create",
        label: project ? `Rechnung für ${project}` : "Rechnung aus Projekt",
        documentType: "invoice",
        ...(project ? { projectName: project } : {}),
      },
    },
    {
      id: "project-task",
      label: "Aufgabe am Projekt",
      followUp: {
        kind: "open_dialog",
        label: "Aufgabe am Projekt",
        dialogId: "task_create",
        dialogPrefill: { linkedEntityType: "project" },
      },
    },
    {
      id: "project-milestone",
      label: "Meilensteine öffnen",
      followUp: {
        kind: "open_dialog",
        label: "Meilensteine öffnen",
        dialogId: "project_milestone_open",
      },
    },
  ];
}
