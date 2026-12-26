import { describe, expect, it } from "vitest";
import {
  buildOrgTree,
  collectDescendantIds,
  listDepartmentsForSelect,
  pruneTreeForProject,
  reduceToContacts,
} from "../org-chart-tree";
import {
  ORG_CHART_NO_DEPARTMENT_ID,
  type OrgChartDepartment,
  type OrgChartPerson,
  type OrgTreeNode,
} from "../org-chart-types";

function dept(
  id: string,
  overrides: Partial<OrgChartDepartment> = {},
): OrgChartDepartment {
  return {
    id,
    name: `Abteilung ${id}`,
    code: null,
    parentDepartmentId: null,
    headEmployeeId: null,
    ...overrides,
  };
}

function person(
  id: string,
  departmentId: string | null,
  overrides: Partial<OrgChartPerson> = {},
): OrgChartPerson {
  return {
    id,
    firstName: "Vorname",
    lastName: `Nachname ${id}`,
    jobTitle: null,
    email: null,
    phone: null,
    mobilePhone: null,
    photoUrl: null,
    departmentId,
    projects: [],
    ...overrides,
  };
}

function collectIds(nodes: OrgTreeNode[]): string[] {
  return nodes.flatMap((node) => [node.id, ...collectIds(node.children)]);
}

describe("buildOrgTree", () => {
  it("baut die Hierarchie aus parentDepartmentId auf", () => {
    const roots = buildOrgTree(
      [dept("a"), dept("b", { parentDepartmentId: "a" }), dept("c", { parentDepartmentId: "b" })],
      [],
    );
    expect(roots).toHaveLength(1);
    expect(roots[0].id).toBe("a");
    expect(roots[0].children[0].id).toBe("b");
    expect(roots[0].children[0].children[0].id).toBe("c");
  });

  it("hängt und dupliziert bei Zyklen in den Daten nicht", () => {
    const roots = buildOrgTree(
      [
        dept("a", { parentDepartmentId: "b" }),
        dept("b", { parentDepartmentId: "a" }),
        dept("c"),
      ],
      [],
    );
    const ids = collectIds(roots);
    expect(ids.sort()).toEqual(["a", "b", "c"]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("behandelt verwaiste Parent-Referenzen als Root", () => {
    const roots = buildOrgTree([dept("a", { parentDepartmentId: "missing" })], []);
    expect(roots).toHaveLength(1);
    expect(roots[0].id).toBe("a");
  });

  it("sammelt Mitarbeiter ohne Abteilung im Pseudo-Knoten", () => {
    const roots = buildOrgTree(
      [dept("a")],
      [person("p1", "a"), person("p2", null), person("p3", "missing")],
    );
    const virtual = roots.find((r) => r.id === ORG_CHART_NO_DEPARTMENT_ID);
    expect(virtual).toBeDefined();
    expect(virtual!.isVirtual).toBe(true);
    expect(virtual!.members.map((m) => m.id).sort()).toEqual(["p2", "p3"]);
  });

  it("setzt die Leitung und entfernt sie aus den Mitgliedern", () => {
    const roots = buildOrgTree(
      [dept("a", { headEmployeeId: "p1" })],
      [person("p1", "a"), person("p2", "a")],
    );
    expect(roots[0].head?.id).toBe("p1");
    expect(roots[0].members.map((m) => m.id)).toEqual(["p2"]);
  });

  it("lässt eine Leitung mit unbekanntem/inaktivem Mitarbeiter still aus", () => {
    const roots = buildOrgTree([dept("a", { headEmployeeId: "gone" })], [person("p1", "a")]);
    expect(roots[0].head).toBeNull();
    expect(roots[0].members.map((m) => m.id)).toEqual(["p1"]);
  });
});

describe("pruneTreeForProject", () => {
  const projectBadge = { projectId: "proj1", code: "P1", name: "Projekt 1", isLead: false };

  it("behält den Vorfahrenpfad von Treffern und filtert Personen", () => {
    const roots = buildOrgTree(
      [dept("a"), dept("b", { parentDepartmentId: "a" }), dept("c", { parentDepartmentId: "a" })],
      [person("p1", "b", { projects: [projectBadge] }), person("p2", "c")],
    );
    const pruned = pruneTreeForProject(roots, "proj1");
    expect(collectIds(pruned).sort()).toEqual(["a", "b"]);
    const b = pruned[0].children[0];
    expect(b.members.map((m) => m.id)).toEqual(["p1"]);
    expect(pruned[0].members).toHaveLength(0);
  });

  it("liefert einen leeren Baum ohne Projekttreffer", () => {
    const roots = buildOrgTree([dept("a")], [person("p1", "a")]);
    expect(pruneTreeForProject(roots, "proj1")).toEqual([]);
  });
});

describe("reduceToContacts", () => {
  it("behält nur Leitungen und entfernt den Pseudo-Knoten", () => {
    const roots = buildOrgTree(
      [dept("a", { headEmployeeId: "p1" }), dept("b", { parentDepartmentId: "a" })],
      [person("p1", "a"), person("p2", "a"), person("p3", null)],
    );
    const reduced = reduceToContacts(roots);
    expect(collectIds(reduced).sort()).toEqual(["a", "b"]);
    expect(reduced[0].head?.id).toBe("p1");
    expect(reduced[0].members).toHaveLength(0);
    expect(reduced[0].children[0].members).toHaveLength(0);
  });
});

describe("collectDescendantIds", () => {
  it("liefert alle Nachfahren und terminiert bei Zyklen", () => {
    const departments = [
      dept("a"),
      dept("b", { parentDepartmentId: "a" }),
      dept("c", { parentDepartmentId: "b" }),
      dept("x", { parentDepartmentId: "y" }),
      dept("y", { parentDepartmentId: "x" }),
    ];
    expect([...collectDescendantIds(departments, "a")].sort()).toEqual(["b", "c"]);
    expect([...collectDescendantIds(departments, "x")].sort()).toEqual(["x", "y"]);
  });
});

describe("listDepartmentsForSelect", () => {
  it("liefert Baumreihenfolge mit Tiefe", () => {
    const options = listDepartmentsForSelect([
      dept("a", { name: "Leitung" }),
      dept("c", { name: "Team", parentDepartmentId: "b" }),
      dept("b", { name: "Office", parentDepartmentId: "a" }),
    ]);
    expect(options.map((o) => [o.id, o.depth])).toEqual([
      ["a", 0],
      ["b", 1],
      ["c", 2],
    ]);
  });
});
