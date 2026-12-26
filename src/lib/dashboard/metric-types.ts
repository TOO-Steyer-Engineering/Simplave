import type { SupabaseClient } from "@supabase/supabase-js";

/** Normalisierte Datenform, die jedes Widget rendern kann. */
export type MetricKind = "scalar" | "breakdown" | "timeseries";

/** Vom Benutzer wählbare Diagrammtypen und Panel-Layouts. */
export type ChartType = "kpi" | "pie" | "bar" | "column" | "list" | "grid";

export type MetricSegment = { label: string; value: number; color?: string };
export type MetricPoint = { label: string; value: number };
export type CurrencyAmount = { currencyCode: string; amountMinor: number };

export type MetricData =
  | { kind: "scalar"; value: number; unit?: string; byCurrency?: CurrencyAmount[] }
  | { kind: "breakdown"; segments: MetricSegment[] }
  | { kind: "timeseries"; points: MetricPoint[] };

export type MetricDomain = "projects" | "finance" | "hr" | "crm";

export type MetricLoadContext = {
  supabase: SupabaseClient;
  tenantId: string;
  /** Server-Translator (für Segment-/Achsenbeschriftungen). */
  t: (key: string) => string;
};

/**
 * Katalog-Eintrag: kuratierte, berechtigungssichere Datenquelle.
 * `permissions` = ANY-of; leeres Array = immer erlaubt.
 */
export type MetricDefinition = {
  id: string;
  labelKey: string;
  domain: MetricDomain;
  permissions: string[];
  kind: MetricKind;
  defaultChart: ChartType;
  supportedCharts: ChartType[];
  load: (ctx: MetricLoadContext) => Promise<MetricData>;
};

/** Serialisierbare Metadaten für den Client (ohne Loader). */
export type MetricMeta = {
  id: string;
  labelKey: string;
  domain: MetricDomain;
  kind: MetricKind;
  defaultChart: ChartType;
  supportedCharts: ChartType[];
};

export function toMetricMeta(def: MetricDefinition): MetricMeta {
  return {
    id: def.id,
    labelKey: def.labelKey,
    domain: def.domain,
    kind: def.kind,
    defaultChart: def.defaultChart,
    supportedCharts: def.supportedCharts,
  };
}

export function chartIsValidForKind(kind: MetricKind, chart: ChartType): boolean {
  switch (kind) {
    case "scalar":
      return chart === "kpi";
    case "breakdown":
      return chart === "pie" || chart === "bar" || chart === "column";
    case "timeseries":
      return chart === "column" || chart === "bar";
    default:
      return false;
  }
}
