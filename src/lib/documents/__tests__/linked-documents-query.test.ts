import { describe, expect, it } from "vitest";
import {
  mergePrimaryAndSecondaryDocumentRows,
  resolveLinkedReadSectionState,
} from "../linked-documents-query";

const base = {
  title: "t",
  status: "draft",
  primary_entity_type: "none",
  primary_entity_id: null as string | null,
  confidentiality: "internal",
  created_at: "2026-01-01T00:00:00Z",
};

describe("mergePrimaryAndSecondaryDocumentRows", () => {
  it("deduplicates when the same id appears in primary and secondary", () => {
    const merged = mergePrimaryAndSecondaryDocumentRows(
      [{ id: "a", ...base, updated_at: "2026-01-02T00:00:00Z" }],
      [{ id: "a", ...base, updated_at: "2026-01-01T00:00:00Z" }]
    );
    expect(merged).toHaveLength(1);
    expect(merged[0]?.id).toBe("a");
    expect(merged[0]?.matchVia).toBe("both");
  });

  it("keeps secondary-only documents and sorts by updated_at descending", () => {
    const merged = mergePrimaryAndSecondaryDocumentRows(
      [{ id: "p", ...base, updated_at: "2026-01-01T00:00:00Z" }],
      [
        { id: "s1", ...base, updated_at: "2026-01-03T00:00:00Z" },
        { id: "s2", ...base, updated_at: "2026-01-02T00:00:00Z" },
      ]
    );
    expect(merged.map((r) => r.id)).toEqual(["s1", "s2", "p"]);
    expect(merged.find((r) => r.id === "s1")?.matchVia).toBe("secondary");
    expect(merged.find((r) => r.id === "p")?.matchVia).toBe("primary");
  });
});

describe("resolveLinkedReadSectionState", () => {
  it("marks no permission without hub CTA", () => {
    const s = resolveLinkedReadSectionState({ ok: false, reason: "no_permission" }, "/hub");
    expect(s.access).toBe("no_permission");
    expect(s.showHubCta).toBe(false);
  });

  it("shows hub CTA for successful empty list", () => {
    const s = resolveLinkedReadSectionState({ ok: true, rows: [] }, "/hub");
    expect(s.access).toBe("empty");
    expect(s.showHubCta).toBe(true);
  });
});
