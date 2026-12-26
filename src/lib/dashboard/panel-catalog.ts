import { filterAllowed, type WidgetAccessContext, type WidgetAccessSpec } from "@/lib/dashboard/widget-access";
import { resolveEmployeeId } from "@/lib/hr/resolve-employee";
import type { ChartType } from "./metric-types";

export const PANEL_IDS = [
  "panel.actionStrip",
  "panel.tasks",
  "panel.punchClock",
  "panel.leaveRequest",
  "panel.agenda",
] as const;
export type PanelId = (typeof PANEL_IDS)[number];

export type PanelDefinition = {
  id: PanelId;
  labelKey: string;
  defaultChart: ChartType;
  supportedCharts: ChartType[];
  /** Leer = für alle Mandanten-Nutzer verfügbar. */
  permissions: string[];
  /** Optional: zusätzliche Verfügbarkeitsbedingung (z. B. Employee-Datensatz/Addon). */
  availability?: WidgetAccessSpec["availability"];
};

export type PanelMeta = {
  id: PanelId;
  labelKey: string;
  defaultChart: ChartType;
  supportedCharts: ChartType[];
};

/** Verfügbar, wenn der User einen Employee-Datensatz hat (Self-Service). */
const requiresEmployee: WidgetAccessSpec["availability"] = async (ctx) =>
  (await resolveEmployeeId(ctx.supabase, ctx.userId)) !== null;

export const PANEL_CATALOG: PanelDefinition[] = [
  {
    id: "panel.actionStrip",
    labelKey: "dashboard.panels.actionStrip",
    defaultChart: "grid",
    supportedCharts: ["list", "grid"],
    permissions: [],
  },
  {
    id: "panel.tasks",
    labelKey: "dashboard.panels.tasks",
    defaultChart: "list",
    supportedCharts: ["list", "grid"],
    permissions: [],
  },
  {
    id: "panel.punchClock",
    labelKey: "dashboard.panels.punchClock",
    defaultChart: "list",
    supportedCharts: ["list"],
    permissions: [],
    availability: requiresEmployee,
  },
  {
    id: "panel.leaveRequest",
    labelKey: "dashboard.panels.leaveRequest",
    defaultChart: "list",
    supportedCharts: ["list"],
    permissions: [],
    availability: requiresEmployee,
  },
  {
    id: "panel.agenda",
    labelKey: "dashboard.panels.agenda",
    defaultChart: "list",
    supportedCharts: ["list"],
    permissions: ["calendar.read", "calendar.write", "mail.manage"],
  },
];

export function toPanelMeta(def: PanelDefinition): PanelMeta {
  return {
    id: def.id,
    labelKey: def.labelKey,
    defaultChart: def.defaultChart,
    supportedCharts: def.supportedCharts,
  };
}

export function getPanelById(id: string): PanelDefinition | undefined {
  return PANEL_CATALOG.find((p) => p.id === id);
}

export async function getAvailablePanels(ctx: WidgetAccessContext): Promise<PanelDefinition[]> {
  return filterAllowed(ctx, PANEL_CATALOG);
}

export function isPanelChart(chart: ChartType): boolean {
  return chart === "list" || chart === "grid";
}
