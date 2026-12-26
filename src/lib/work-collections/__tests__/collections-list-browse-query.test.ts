import { describe, expect, it } from "vitest";
import {
  filterCollectionBrowseRows,
  sortCollectionBrowseRows,
} from "@/lib/work-collections/collections-list-browse-query";

const rows = [
  {
    id: "1",
    name: "Alpha",
    description: "Zebra",
    archivedAt: null,
    projectIds: ["p-a"],
  },
  {
    id: "2",
    name: "Beta",
    description: "Apple",
    archivedAt: "2026-01-01T00:00:00Z",
    projectIds: ["p-b", "p-a"],
  },
  {
    id: "3",
    name: "Gamma",
    description: null,
    archivedAt: null,
    projectIds: [],
  },
];

describe("filterCollectionBrowseRows", () => {
  it("blendet Archivierte aus, wenn showArchived false", () => {
    expect(
      filterCollectionBrowseRows(rows, { showArchived: false }).map((r) => r.id),
    ).toEqual(["1", "3"]);
  });

  it("filtert nach Name (exakt) und Projekt-Id", () => {
    expect(
      filterCollectionBrowseRows(rows, {
        showArchived: true,
        filterName: "Beta",
        filterProjectId: "p-a",
      }).map((r) => r.id),
    ).toEqual(["2"]);
  });

  it("kombiniert Freitextsuche mit den Browse-Filtern", () => {
    expect(
      filterCollectionBrowseRows(rows, {
        showArchived: true,
        query: "app",
      }).map((r) => r.id),
    ).toEqual(["2"]);
  });
});

describe("sortCollectionBrowseRows", () => {
  const nameById = { "p-a": "Neubau", "p-b": "Abbruch" };

  it("sortiert nach Name aufsteigend", () => {
    expect(
      sortCollectionBrowseRows(rows, { sort: "name", order: "asc" }).map((r) => r.name),
    ).toEqual(["Alpha", "Beta", "Gamma"]);
  });

  it("sortiert nach Beschreibung absteigend (leere zuletzt)", () => {
    expect(
      sortCollectionBrowseRows(rows, { sort: "description", order: "desc" }).map(
        (r) => r.id,
      ),
    ).toEqual(["1", "2", "3"]);
  });

  it("sortiert nach erstem Projektnamen", () => {
    expect(
      sortCollectionBrowseRows(rows, {
        sort: "projects",
        order: "asc",
        projectNameById: nameById,
      }).map((r) => r.id),
    ).toEqual(["2", "1", "3"]);
  });
});
