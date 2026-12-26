import type { CentralSteeringQuery } from "@/lib/finance/central-steering-query";
import {
  parseCentralSteeringQuery,
  serializeCentralSteeringQuery,
} from "@/lib/finance/central-steering-query";
import { Routes } from "@/lib/routes";

export function buildCentralSteeringHref(
  route: string,
  query: CentralSteeringQuery,
): string {
  const p = serializeCentralSteeringQuery(query);
  const qs = p.toString();
  return qs ? `${route}?${qs}` : route;
}

export function centralSteeringDefaultQuery(): CentralSteeringQuery {
  return parseCentralSteeringQuery({});
}

export function centralSteeringFiltersActive(
  query: CentralSteeringQuery,
  defaults: Pick<CentralSteeringQuery, "asOf" | "processFrom" | "processTo"> = centralSteeringDefaultQuery(),
): boolean {
  return Boolean(
    query.asOf !== defaults.asOf ||
      query.processFrom !== defaults.processFrom ||
      query.processTo !== defaults.processTo ||
      query.customerId ||
      query.vendorId ||
      query.legalEntityId ||
      query.apStatus ||
      (query.trendGranularity && query.trendGranularity !== "month"),
  );
}

export const CENTRAL_STEERING_ROUTE = Routes.finance.steering;
