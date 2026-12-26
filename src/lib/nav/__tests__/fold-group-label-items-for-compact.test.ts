import { describe, expect, it } from "vitest";
import {
  foldGroupLabelItemsForCompact,
  foldSectionsToCompactRows,
  unwrapCompactHubSection,
} from "@/lib/nav/fold-group-label-items-for-compact";

describe("foldGroupLabelItemsForCompact", () => {
  it("fasst gleich gelabelte Blätter zu einem Parent mit subItems", () => {
    const folded = foldGroupLabelItemsForCompact([
      { href: "/scan", label: "Scan" },
      { href: "/offers", label: "Angebote", groupLabel: "Auftrag" },
      { href: "/invoices", label: "Rechnungen", groupLabel: "Auftrag" },
      { href: "/steer", label: "Steuerung", groupLabel: "Steuerung" },
      { href: "/plan", label: "Plan", groupLabel: "Steuerung" },
    ]);
    expect(folded).toHaveLength(3);
    expect(folded[0]?.href).toBe("/scan");
    expect(folded[1]?.label).toBe("Auftrag");
    expect(folded[1]?.subItems?.map((s) => s.href)).toEqual(["/offers", "/invoices"]);
    expect(folded[2]?.label).toBe("Steuerung");
    expect(folded[2]?.subItems).toHaveLength(2);
  });

  it("lässt lose Einzelpunkte unverändert", () => {
    const folded = foldGroupLabelItemsForCompact([
      { href: "/tasks", label: "Aufgaben" },
      { href: "/notes", label: "Notizen" },
    ]);
    expect(folded.map((i) => i.href)).toEqual(["/tasks", "/notes"]);
  });
});

describe("foldSectionsToCompactRows", () => {
  it("macht aus einer Sektion mit mehreren Blättern eine Hub-Zeile mit einklappbaren subItems", () => {
    const [row] = foldSectionsToCompactRows([
      {
        id: "alltag",
        label: "Alltag",
        baseHref: "/dashboard/tasks",
        items: [
          { href: "/dashboard/tasks", label: "Aufgaben" },
          { href: "/dashboard/notes", label: "Notizen" },
        ],
      },
    ]);
    expect(row?.items).toHaveLength(1);
    expect(row?.items[0]?.href).toBe("/dashboard/tasks");
    expect(row?.items[0]?.label).toBe("Alltag");
    expect(row?.items[0]?.subItems?.map((s) => s.href)).toEqual([
      "/dashboard/tasks",
      "/dashboard/notes",
    ]);
  });

  it("unwrapCompactHubSection legt Hub-Kinder als Section-Items frei", () => {
    const [row] = foldSectionsToCompactRows([
      {
        id: "alltag",
        label: "Alltag",
        baseHref: "/dashboard/tasks",
        items: [
          { href: "/dashboard/tasks", label: "Aufgaben" },
          { href: "/dashboard/notes", label: "Notizen" },
        ],
      },
    ]);
    const unwrapped = unwrapCompactHubSection(row!);
    expect(unwrapped.items.map((i) => i.href)).toEqual([
      "/dashboard/tasks",
      "/dashboard/notes",
    ]);
  });
});

