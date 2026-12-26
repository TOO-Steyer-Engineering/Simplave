export type SiteLogPhaseStatus = "open" | "in_progress" | "done";

export type SiteLogPhaseRow = {
  id: string;
  name: string;
  status: SiteLogPhaseStatus;
};

export type SiteLogPhaseAmpel = "gray" | "green" | "yellow" | "red";

export function computeSectionPhaseProgress(phases: SiteLogPhaseRow[]) {
  const total = phases.length;
  if (total === 0) {
    return { done: 0, total: 0, percent: 0, ampel: "gray" as SiteLogPhaseAmpel };
  }

  const done = phases.filter((p) => p.status === "done").length;
  const inProgress = phases.filter((p) => p.status === "in_progress").length;
  const percent = Math.round((done / total) * 100);

  let ampel: SiteLogPhaseAmpel = "red";
  if (percent === 100) ampel = "green";
  else if (percent > 0 || inProgress > 0) ampel = "yellow";

  return { done, total, percent, ampel };
}

export const siteLogPhaseAmpelClass: Record<SiteLogPhaseAmpel, string> = {
  gray: "bg-muted-foreground/40",
  green: "bg-[var(--status-ok)]",
  yellow: "bg-[var(--status-warn)]",
  red: "bg-[var(--status-bad)]",
};

export const siteLogPhaseStatusDotClass: Record<SiteLogPhaseStatus, string> = {
  open: "bg-[var(--status-bad)]",
  in_progress: "bg-[var(--status-warn)]",
  done: "bg-[var(--status-ok)]",
};
