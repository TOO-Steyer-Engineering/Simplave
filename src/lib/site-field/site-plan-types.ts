import type { PlanFileKind } from "@/lib/projects/site-log-types";

import type { PlanPhaseRow, PlanPin, PlanSectionRow } from "./site-plan-rooms";

export type SitePlanFile = {
  id: string;
  name: string;
  kind: PlanFileKind;
  mimeType: string | null;
  pageCount: number;
  signedUrl: string | null;
  updatedAt: string;
};

/** Eintrag oder Aufgabe mit Bezug auf einen Raum. */
export type SitePlanItem = {
  id: string;
  kind: "entry" | "task";
  sectionId: string;
  pin: PlanPin | null;
  text: string;
  at: string;
  category: string | null;
  status: string | null;
  dueDate: string | null;
};

export type SitePlanTemplate = { id: string; name: string; trade: string; phaseCount: number; isSystem: boolean };

export type SitePlanData = {
  plans: SitePlanFile[];
  sections: PlanSectionRow[];
  phases: PlanPhaseRow[];
  items: SitePlanItem[];
  templates: SitePlanTemplate[];
  canManagePlan: boolean;
  canWritePhases: boolean;
};
