export type OfferItemSnapshot = {
  id: string;
  position: number;
  title: string;
  description: string | null;
  quantity: number | string | null;
  unit: string | null;
};

export type ProjectWorkLineDraft = {
  source_offer_item_id: string;
  position: number;
  title: string;
  description: string | null;
  quantity: number;
  unit: string | null;
};

export type WorkLineBookableError =
  | "PUNCH_WORK_LINE_PROJECT_REQUIRED"
  | "PUNCH_WORK_LINE_INVALID"
  | "PUNCH_WORK_LINE_HIDDEN";

export type WorkLineVisibilityRow = {
  id: string;
  is_visible_to_crew: boolean;
};

export type WorkLineMilestoneRow = {
  id: string;
  milestone_id: string | null;
  is_visible_to_crew: boolean;
};

function asQuantity(value: number | string | null | undefined): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export function offerItemToWorkLineDraft(item: OfferItemSnapshot): ProjectWorkLineDraft {
  const titleTrim = item.title.trim();
  const descTrim = (item.description ?? "").trim();
  const title =
    titleTrim || (descTrim ? descTrim.slice(0, 120) : `Position ${item.position}`);
  return {
    source_offer_item_id: item.id,
    position: item.position,
    title,
    description: item.description,
    quantity: asQuantity(item.quantity),
    unit: item.unit,
  };
}

export function formatWorkLineLabel(line: { position: number; title: string }): string {
  return `${line.position}. ${line.title}`;
}

export function visibleWorkLinesForCrew<T extends WorkLineVisibilityRow>(
  lines: T[],
  canManage: boolean,
): T[] {
  if (canManage) return lines;
  return lines.filter((line) => line.is_visible_to_crew);
}

export function workLinesSelectableForMilestone<T extends WorkLineMilestoneRow>(
  lines: T[],
  opts: { canManage: boolean },
): T[] {
  return visibleWorkLinesForCrew(lines, opts.canManage).filter((line) => line.milestone_id == null);
}

export function assertWorkLineBookable(input: {
  projectId: string | null;
  workLineId: string | null;
  line: { id: string; project_id: string; is_visible_to_crew: boolean } | null;
}): WorkLineBookableError | null {
  if (!input.workLineId) return null;
  if (!input.projectId) return "PUNCH_WORK_LINE_PROJECT_REQUIRED";
  if (!input.line || input.line.id !== input.workLineId || input.line.project_id !== input.projectId) {
    return "PUNCH_WORK_LINE_INVALID";
  }
  if (!input.line.is_visible_to_crew) return "PUNCH_WORK_LINE_HIDDEN";
  return null;
}

export function workLineLabelsByEmployeeDate(
  rows: Array<{ employeeId: string; workDate: string; title: string }>,
): Map<string, string> {
  const grouped = new Map<string, string[]>();
  for (const row of rows) {
    const key = `${row.employeeId}|${row.workDate}`;
    const list = grouped.get(key) ?? [];
    if (!list.includes(row.title)) list.push(row.title);
    grouped.set(key, list);
  }
  const out = new Map<string, string>();
  for (const [key, titles] of grouped) {
    out.set(key, titles.join(", "));
  }
  return out;
}
