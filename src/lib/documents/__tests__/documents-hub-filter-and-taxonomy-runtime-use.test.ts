import { describe, expect, it } from "vitest";
import {
  DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS,
  hubCreatedAtRangeLowerBoundIso,
  hubCreatedAtRangeUpperBoundIso,
  parseDocumentsHubListFiltersFromSearchParams,
  parseDocumentsHubPrimaryEntityFilter,
  parseDocumentsHubQueryText,
} from "../documents-hub-filter-and-taxonomy-runtime-use";

describe("documents-hub-filter-and-taxonomy-runtime-use", () => {
  it("parseDocumentsHubQueryText normalisiert und kürzt", () => {
    expect(parseDocumentsHubQueryText(undefined)).toBe(null);
    expect(parseDocumentsHubQueryText("   ")).toBe(null);
    expect(parseDocumentsHubQueryText("a%b_c")).toBe("a b c");
    expect(parseDocumentsHubQueryText("hello")).toBe("hello");
  });

  it("parseDocumentsHubPrimaryEntityFilter akzeptiert nur gültige DB-Werte", () => {
    expect(parseDocumentsHubPrimaryEntityFilter(undefined)).toBe(null);
    expect(parseDocumentsHubPrimaryEntityFilter("")).toBe(null);
    expect(parseDocumentsHubPrimaryEntityFilter("invoice")).toBe("invoice");
    expect(parseDocumentsHubPrimaryEntityFilter("invalid")).toBe(null);
  });

  it("parseDocumentsHubListFiltersFromSearchParams liest q, pet, date_from, date_to", () => {
    const f = parseDocumentsHubListFiltersFromSearchParams({
      [DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS.queryText]: "  Test ",
      [DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS.primaryEntityType]: "project",
      [DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS.dateFrom]: "2026-03-01",
      [DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS.dateTo]: "2026-03-28",
    });
    expect(f.queryText).toBe("Test");
    expect(f.primaryEntityType).toBe("project");
    expect(f.dateFromDay).toBe("2026-03-01");
    expect(f.dateToDay).toBe("2026-03-28");
    expect(f.dateStrategy).toBe("hub_list_created_at");
  });

  it("ignoriert ungültige Datums- und pet-Werte", () => {
    const f = parseDocumentsHubListFiltersFromSearchParams({
      [DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS.dateFrom]: "2026-02-30",
      [DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS.primaryEntityType]: "not_a_type",
    });
    expect(f.dateFromDay).toBe(null);
    expect(f.primaryEntityType).toBe(null);
  });

  it("hubCreatedAtRange* erzeugt inklusive UTC-Grenzen", () => {
    expect(hubCreatedAtRangeLowerBoundIso("2026-01-15")).toBe("2026-01-15T00:00:00.000Z");
    expect(hubCreatedAtRangeUpperBoundIso("2026-01-15")).toBe("2026-01-15T23:59:59.999Z");
  });
});
