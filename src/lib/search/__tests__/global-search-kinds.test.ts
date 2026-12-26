import { describe, expect, it } from "vitest";
import {
  GLOBAL_SEARCH_KIND_ORDER,
  GLOBAL_SEARCH_LIMIT_PER_KIND,
  GLOBAL_SEARCH_MIN_QUERY_LENGTH,
  groupGlobalSearchRows,
  isGlobalSearchQueryReady,
  kindsForPermissions,
  listHrefForKind,
  normalizeGlobalSearchQuery,
  orderKindsForChipBar,
} from "../global-search-kinds";

describe("global-search-kinds", () => {
  it("normalisiert und prüft Mindestlänge", () => {
    expect(normalizeGlobalSearchQuery("  ab  ")).toBe("ab");
    expect(isGlobalSearchQueryReady("a")).toBe(false);
    expect(isGlobalSearchQueryReady("ab")).toBe(true);
    expect(GLOBAL_SEARCH_MIN_QUERY_LENGTH).toBe(2);
  });

  it("mappt Modulrechte auf Kinds", () => {
    const none = {
      projects: false,
      finance: false,
      crm: false,
      tasks: false,
      inventory: false,
      hr: false,
      collections: false,
      company: false,
      settingsAccess: false,
      templates: false,
      workflows: false,
      sequences: false,
      files: false,
      notes: false,
    };
    expect(kindsForPermissions({ ...none, projects: true })).toEqual(["project", "site_log"]);
    expect(kindsForPermissions({ ...none, finance: true })).toEqual([
      "offer",
      "order",
      "invoice",
      "credit_note",
      "delivery_note",
      "customer",
      "vendor",
      "contact",
    ]);
    expect(kindsForPermissions(none)).toEqual([]);
  });

  it("listHrefForKind liefert kanonische Listen", () => {
    expect(listHrefForKind("lead")).toBe("/dashboard/crm/leads");
    expect(listHrefForKind("project")).toBe("/dashboard/projects/list");
  });

  it("orderKindsForChipBar stellt active nach vorne", () => {
    expect(orderKindsForChipBar(["project", "lead", "offer"], "lead")).toEqual([
      "lead",
      "project",
      "offer",
    ]);
  });

  it("kindsForPermissions mappt crm und finance", () => {
    const empty = {
      projects: false,
      finance: false,
      crm: true,
      tasks: false,
      inventory: false,
      hr: false,
      collections: false,
      company: false,
      settingsAccess: false,
      templates: false,
      workflows: false,
      sequences: false,
      files: false,
      notes: false,
    };
    expect(kindsForPermissions(empty)).toEqual(["lead", "opportunity"]);
  });

  it("gruppiert in fester Reihenfolge und capped", () => {
    const many = Array.from({ length: GLOBAL_SEARCH_LIMIT_PER_KIND + 2 }, (_, i) => ({
      entity_kind: "offer",
      entity_id: `o${i}`,
      title: `Offer ${i}`,
      subtitle: null,
      href: `/dashboard/finance/finance-core-offers/o${i}`,
    }));
    const groups = groupGlobalSearchRows(
      [
        { entity_kind: "customer", entity_id: "c1", title: "C", subtitle: null, href: "/c" },
        ...many,
        { entity_kind: "project", entity_id: "p1", title: "P", subtitle: "code", href: "/p" },
        { entity_kind: "nope", entity_id: "x", title: "X", subtitle: null, href: "/x" },
      ],
      GLOBAL_SEARCH_KIND_ORDER,
    );
    expect(groups.map((g) => g.kind)).toEqual(["project", "offer", "customer"]);
    expect(groups.find((g) => g.kind === "offer")!.items).toHaveLength(GLOBAL_SEARCH_LIMIT_PER_KIND);
  });

  it("file und wiki_note nur im Projekt-Scope", () => {
    const none = {
      projects: false,
      finance: false,
      crm: false,
      tasks: false,
      inventory: false,
      hr: false,
      collections: false,
      company: false,
      settingsAccess: false,
      templates: false,
      workflows: false,
      sequences: false,
      files: false,
      notes: false,
    };
    const perms = { ...none, files: true, notes: true, projects: true, tasks: true };
    expect(kindsForPermissions(perms)).not.toContain("file");
    expect(kindsForPermissions(perms)).not.toContain("wiki_note");
    const order = kindsForPermissions(perms, { projectScoped: true });
    expect(order).toEqual(expect.arrayContaining(["project", "task", "wiki_note", "file", "site_log"]));
    expect(order.indexOf("task")).toBeLessThan(order.indexOf("wiki_note"));
    expect(order.indexOf("wiki_note")).toBeLessThan(order.indexOf("file"));
  });
});
