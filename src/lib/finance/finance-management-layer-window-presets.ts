import {
  defaultProcessWindowForAsOf,
  type ApLiabilitiesSteeringQuery,
} from "./ap-liabilities-steering-query";
import {
  serializeCentralSteeringQuery,
  type CentralSteeringQuery,
} from "./central-steering-query";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type ManagementLayerWindowPreset = "month" | "30d" | "90d" | "ytd";

function isoDateUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return isoDateUtc(d);
}

export function resolveManagementLayerWindowPreset(
  preset: ManagementLayerWindowPreset,
  referenceDate = isoDateUtc(new Date())
): Pick<ApLiabilitiesSteeringQuery, "asOf" | "processFrom" | "processTo"> {
  const asOf = DATE_RE.test(referenceDate) ? referenceDate : isoDateUtc(new Date());

  if (preset === "month") {
    const { from, to } = defaultProcessWindowForAsOf(asOf);
    return { asOf, processFrom: from, processTo: to };
  }
  if (preset === "30d") {
    return { asOf, processFrom: addDays(asOf, -29), processTo: asOf };
  }
  if (preset === "90d") {
    return { asOf, processFrom: addDays(asOf, -89), processTo: asOf };
  }
  const year = asOf.slice(0, 4);
  return { asOf, processFrom: `${year}-01-01`, processTo: asOf };
}

export function isManagementLayerWindowPresetActive(
  query: CentralSteeringQuery,
  preset: ManagementLayerWindowPreset
): boolean {
  const target = resolveManagementLayerWindowPreset(preset, query.asOf);
  return (
    query.asOf === target.asOf &&
    query.processFrom === target.processFrom &&
    query.processTo === target.processTo
  );
}

export function buildManagementLayerPresetHref(
  actionHref: string,
  base: CentralSteeringQuery,
  preset: ManagementLayerWindowPreset,
  opts?: { trendGrain?: "week" | "month"; showTrendGrain?: boolean }
): string {
  const dates = resolveManagementLayerWindowPreset(preset, base.asOf);
  const q: CentralSteeringQuery = {
    ...base,
    ...dates,
    trendGranularity:
      opts?.showTrendGrain && opts.trendGrain ? opts.trendGrain : base.trendGranularity,
  };
  const qs = serializeCentralSteeringQuery(q).toString();
  if (!qs) return actionHref;
  const sep = actionHref.includes("?") ? "&" : "?";
  return `${actionHref}${sep}${qs}`;
}
