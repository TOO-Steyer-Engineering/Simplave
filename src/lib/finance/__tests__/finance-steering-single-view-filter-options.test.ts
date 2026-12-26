import { describe, expect, it } from "vitest";
import {
  applyFinanceSteeringScopeSelection,
  buildFinanceSteeringProjectOptions,
  clampFinanceSteeringDateRange,
  filterFinanceSteeringProjectsForCustomer,
  resolveFinanceSteeringDateBounds,
} from "../finance-steering-single-view-filter-options";

const customers = [
  { id: "cust-a", name: "Kunde A" },
  { id: "cust-b", name: "Bäckerei Brandt GmbH" },
];

describe("finance-steering-single-view-filter-options", () => {
  const projects = buildFinanceSteeringProjectOptions(
    [
      {
        id: "p1",
        name: "Projekt Alpha",
        customer_name: "Kunde A",
        start_date: "2025-01-01",
        end_date: "2025-06-30",
      },
      {
        id: "p2",
        name: "Projekt Beta",
        customer_name: "Bäckerei Brandt GmbH",
        start_date: "2025-03-01",
        end_date: "2025-12-31",
      },
      {
        id: "p3",
        name: "Unmapped",
        customer_name: null,
        start_date: "2024-01-01",
        end_date: "2024-12-31",
      },
    ],
    customers,
    [{ projectId: "p3", customerId: "cust-b" }]
  );

  it("maps customer via name and invoice links", () => {
    expect(projects.find((p) => p.id === "p1")?.customerId).toBe("cust-a");
    expect(projects.find((p) => p.id === "p2")?.customerId).toBe("cust-b");
    expect(projects.find((p) => p.id === "p3")?.customerId).toBe("cust-b");
  });

  it("filters projects by customer", () => {
    const filtered = filterFinanceSteeringProjectsForCustomer(projects, "cust-b");
    expect(filtered.map((p) => p.id).sort()).toEqual(["p2", "p3"]);
  });

  it("resolves date bounds for customer and project", () => {
    expect(resolveFinanceSteeringDateBounds(projects, "cust-a", undefined)).toEqual({
      min: "2025-01-01",
      max: "2025-06-30",
    });
    expect(resolveFinanceSteeringDateBounds(projects, "cust-b", undefined)).toEqual({
      min: "2024-01-01",
      max: "2025-12-31",
    });
    expect(resolveFinanceSteeringDateBounds(projects, undefined, "p2")).toEqual({
      min: "2025-03-01",
      max: "2025-12-31",
    });
  });

  it("clamps date range to bounds", () => {
    const bounds = { min: "2025-03-01", max: "2025-09-30" };
    expect(
      clampFinanceSteeringDateRange("2025-01-01", "2025-12-31", bounds)
    ).toEqual({ dateFrom: "2025-03-01", dateTo: "2025-09-30" });
  });

  it("clears incompatible project when customer changes", () => {
    const next = applyFinanceSteeringScopeSelection(
      {
        customer: "cust-a",
        project: "p2",
        dateFrom: "2025-01-01",
        dateTo: "2025-12-31",
        preset: "90d",
      },
      projects,
      { customer: "cust-a" }
    );
    expect(next.project).toBeUndefined();
    expect(next.dateFrom).toBe("2025-01-01");
    expect(next.dateTo).toBe("2025-06-30");
    expect(next.preset).toBe("custom");
  });

  it("sets customer when project is selected", () => {
    const next = applyFinanceSteeringScopeSelection(
      {
        dateFrom: "2025-01-01",
        dateTo: "2025-12-31",
        preset: "90d",
      },
      projects,
      { project: "p2" }
    );
    expect(next.customer).toBe("cust-b");
    expect(next.project).toBe("p2");
    expect(next.dateFrom).toBe("2025-03-01");
    expect(next.dateTo).toBe("2025-12-31");
  });
});
