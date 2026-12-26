import {
  computeSectionPhaseProgress,
  type SiteLogPhaseAmpel,
  type SiteLogPhaseRow,
} from "@/lib/projects/site-log-phase-progress";
import { siteLogSectionLabel } from "@/lib/projects/site-log-section-label";

export type SiteLogTradeOption = {
  sectionId: string;
  label: string;
  trade: string | null;
  percent: number;
  ampel: SiteLogPhaseAmpel;
  phases: SiteLogPhaseRow[];
};

type SectionLike = {
  id: string;
  plan_id: string;
  label?: string | null;
  trade?: string | null;
  room?: string | null;
};

type PhaseLike = {
  id: string;
  section_id: string;
  name: string;
  status: SiteLogPhaseRow["status"];
};

export function buildSiteLogTradeOptions(
  sections: SectionLike[],
  phases: PhaseLike[],
  t: (key: string, vars?: Record<string, string | number>) => string
): SiteLogTradeOption[] {
  const phasesBySection = new Map<string, SiteLogPhaseRow[]>();
  for (const phase of phases) {
    const list = phasesBySection.get(phase.section_id) ?? [];
    list.push({ id: phase.id, name: phase.name, status: phase.status });
    phasesBySection.set(phase.section_id, list);
  }

  const byPlan = new Map<string, SectionLike[]>();
  for (const section of sections) {
    const list = byPlan.get(section.plan_id) ?? [];
    list.push(section);
    byPlan.set(section.plan_id, list);
  }

  const options: SiteLogTradeOption[] = [];
  for (const planSections of byPlan.values()) {
    planSections.forEach((section, index) => {
      const sectionPhases = phasesBySection.get(section.id) ?? [];
      const { percent, ampel } = computeSectionPhaseProgress(sectionPhases);
      options.push({
        sectionId: section.id,
        label: siteLogSectionLabel(section, t, index),
        trade: section.trade?.trim() || null,
        percent,
        ampel,
        phases: sectionPhases,
      });
    });
  }

  return options.sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
}
