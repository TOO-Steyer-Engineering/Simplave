import { describe, expect, it } from "vitest";
import { DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS } from "../documents-hub-filter-and-taxonomy-runtime-use";

/**
 * DHFUIRC: HTML-GET-Parameter-Namen müssen mit dem Server-Parser übereinstimmen
 * (siehe `parseDocumentsHubListFiltersFromSearchParams` / `page.tsx`).
 */
describe("documents-hub-filter-ui-release-candidate", () => {
  it("stellt stabile Query-Keys für Hub-Filter bereit", () => {
    expect(DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS).toEqual({
      queryText: "q",
      primaryEntityType: "pet",
      dateFrom: "date_from",
      dateTo: "date_to",
    });
  });
});
