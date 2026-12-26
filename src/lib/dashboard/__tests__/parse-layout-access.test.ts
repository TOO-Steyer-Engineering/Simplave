import { describe, expect, it } from "vitest";
import { parseLayout, LAYOUT_VERSION } from "@/lib/dashboard/dashboard-layout";
import type { MetricDefinition } from "@/lib/dashboard/metric-types";
import type { PanelDefinition } from "@/lib/dashboard/panel-catalog";

const crmMetric: MetricDefinition = {
  id: "crm.something",
  labelKey: "x",
  domain: "projects",
  permissions: ["crm.read"],
  kind: "scalar",
  defaultChart: "kpi",
  supportedCharts: ["kpi"],
  load: async () => ({ kind: "scalar", value: 0 }),
};

const allowedPanel: PanelDefinition = {
  id: "panel.tasks",
  labelKey: "x",
  defaultChart: "list",
  supportedCharts: ["list", "grid"],
  permissions: [],
};

describe("parseLayout access enforcement", () => {
  it("drops a metric widget that is not in the allowed list", () => {
    const raw = {
      v: LAYOUT_VERSION,
      widgets: [
        { i: "a", kind: "metric", metricId: "finance.openInvoices", chart: "kpi", x: 0, y: 0, w: 3, h: 2 },
        { i: "b", kind: "metric", metricId: "crm.something", chart: "kpi", x: 3, y: 0, w: 3, h: 2 },
      ],
    };
    const parsed = parseLayout(raw, [crmMetric], [allowedPanel]);
    expect(parsed.map((w) => w.metricId)).toEqual(["crm.something"]);
  });

  it("drops a panel widget that is not in the allowed list", () => {
    const raw = {
      v: LAYOUT_VERSION,
      widgets: [
        { i: "a", kind: "panel", panelId: "panel.actionStrip", chart: "list", x: 0, y: 0, w: 6, h: 3 },
        { i: "b", kind: "panel", panelId: "panel.tasks", chart: "list", x: 0, y: 3, w: 6, h: 3 },
      ],
    };
    const parsed = parseLayout(raw, [crmMetric], [allowedPanel]);
    expect(parsed.map((w) => w.panelId)).toEqual(["panel.tasks"]);
  });

  it("returns an empty layout when nothing is allowed", () => {
    const raw = {
      v: LAYOUT_VERSION,
      widgets: [
        { i: "a", kind: "metric", metricId: "finance.openInvoices", chart: "kpi", x: 0, y: 0, w: 3, h: 2 },
      ],
    };
    const parsed = parseLayout(raw, [], []);
    expect(parsed).toEqual([]);
  });

  it("keeps more than 24 widgets instead of truncating the board", () => {
    const widgets = Array.from({ length: 30 }, (_, i) => ({
      i: `w${i}`,
      kind: "metric" as const,
      metricId: "crm.something",
      chart: "kpi" as const,
      x: 0,
      y: i,
      w: 3,
      h: 1,
    }));
    const parsed = parseLayout({ v: LAYOUT_VERSION, widgets }, [crmMetric], []);
    expect(parsed).toHaveLength(30);
  });
});
