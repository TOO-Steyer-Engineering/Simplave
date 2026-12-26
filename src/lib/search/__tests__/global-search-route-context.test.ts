import { describe, expect, it } from "vitest";
import {
  GLOBAL_SEARCH_KIND_ORDER,
  listHrefForKind,
} from "../global-search-kinds";
import {
  ROUTE_RULES,
  resolveGlobalSearchRouteContext,
} from "../global-search-route-context";

describe("resolveGlobalSearchRouteContext", () => {
  it("mappt indexierte Listen auf kind", () => {
    expect(resolveGlobalSearchRouteContext("/dashboard/crm/leads")).toEqual({
      type: "kind",
      kind: "lead",
    });
    expect(resolveGlobalSearchRouteContext("/dashboard/crm/leads/abc")).toEqual({
      type: "kind",
      kind: "lead",
    });
  });

  it("mappt Kontext-Listen ohne Index auf thisList", () => {
    expect(resolveGlobalSearchRouteContext("/dashboard/finance/budget-vs-actual")).toEqual({
      type: "thisList",
      listHref: "/dashboard/finance/budget-vs-actual",
    });
    expect(
      resolveGlobalSearchRouteContext("/dashboard/finance/budget-vs-actual/details"),
    ).toEqual({
      type: "thisList",
      listHref: "/dashboard/finance/budget-vs-actual/details",
    });
  });

  it("gibt none für unbekannte Routen zurück", () => {
    expect(resolveGlobalSearchRouteContext("/dashboard")).toEqual({ type: "none" });
    expect(resolveGlobalSearchRouteContext("/settings")).toEqual({ type: "none" });
  });

  it("liefert für alle kanonischen listHrefForKind-Pfade den passenden kind", () => {
    for (const kind of GLOBAL_SEARCH_KIND_ORDER) {
      const href = listHrefForKind(kind);
      expect(resolveGlobalSearchRouteContext(href)).toEqual({ type: "kind", kind });
    }
  });

  it("mappt weitere Projektlisten auf project", () => {
    expect(resolveGlobalSearchRouteContext("/dashboard/projects/favorites")).toEqual({
      type: "kind",
      kind: "project",
    });
    expect(resolveGlobalSearchRouteContext("/dashboard/projects/recent")).toEqual({
      type: "kind",
      kind: "project",
    });
  });

  it("bevorzugt längere Prefixe (site_log vor project)", () => {
    expect(resolveGlobalSearchRouteContext("/dashboard/projects/site-logs")).toEqual({
      type: "kind",
      kind: "site_log",
    });
    expect(resolveGlobalSearchRouteContext("/dashboard/projects/list")).toEqual({
      type: "kind",
      kind: "project",
    });
  });

  it("mappt Sequenz-Unterrouten auf sequence", () => {
    expect(resolveGlobalSearchRouteContext("/settings/modules/finance/sequences")).toEqual({
      type: "kind",
      kind: "sequence",
    });
    expect(resolveGlobalSearchRouteContext("/settings/modules/hr/sequences")).toEqual({
      type: "kind",
      kind: "sequence",
    });
    expect(resolveGlobalSearchRouteContext("/settings/modules/projects/sequences")).toEqual({
      type: "kind",
      kind: "sequence",
    });
  });

  it("unterscheidet template library (kind) von variables (thisList)", () => {
    expect(resolveGlobalSearchRouteContext("/settings/templates/library")).toEqual({
      type: "kind",
      kind: "template",
    });
    expect(resolveGlobalSearchRouteContext("/settings/templates/variables")).toEqual({
      type: "thisList",
      listHref: "/settings/templates/variables",
    });
  });

  it("unterscheidet automations (kind workflow) von runs (thisList)", () => {
    expect(resolveGlobalSearchRouteContext("/settings/integrations/automations")).toEqual({
      type: "kind",
      kind: "workflow",
    });
    expect(resolveGlobalSearchRouteContext("/settings/integrations/automations/runs")).toEqual({
      type: "thisList",
      listHref: "/settings/integrations/automations/runs",
    });
  });

  it("mappt weitere searchId-Kontextlisten auf thisList", () => {
    const thisListPaths = [
      "/dashboard/finance/open-items",
      "/dashboard/finance/document-registry",
      "/dashboard/finance/belegscan",
      "/dashboard/finance/ap-liabilities-steering",
      "/dashboard/finance/payments",
      "/dashboard/finance/documents",
      "/dashboard/finance/plan-budget",
      "/dashboard/finance/actual-families-comparison",
      "/dashboard/finance/receivables-reporting",
      "/dashboard/finance/finance-core-accounts-payable",
      "/dashboard/finance/finance-core-audit",
      "/dashboard/finance/finance-core-dunning",
      "/dashboard/finance/finance-core-expense-receipts",
      "/dashboard/finance/finance-core-payment-confirmations",
      "/dashboard/finance/finance-core-proforma-invoices",
      "/dashboard/finance/finance-core-receipts",
      "/dashboard/finance/finance-core-vendor-payment-runs",
      "/dashboard/finance/finance-core-vendor-payment-reporting",
      "/dashboard/finance/employee-payment-runs",
      "/dashboard/finance/employee-payment-run-visibility",
      "/dashboard/finance/steering",
      "/dashboard/finance/datev-export",
      "/dashboard/crm/pipeline",
      "/dashboard/inventory/movements",
      "/dashboard/inventory/reservations",
      "/dashboard/inventory/transfers",
      "/dashboard/inventory/counts",
      "/dashboard/inventory/stock",
      "/dashboard/projects/members",
      "/dashboard/projects/reports/milestones",
      "/dashboard/projects/reports/status",
      "/dashboard/hr/hr-core-payroll",
      "/dashboard/hr/hr-core-projects",
      "/dashboard/hr/hr-core-contract-types",
      "/dashboard/hr/hr-core-documents",
      "/settings/modules/finance/sites",
    ] as const;

    for (const path of thisListPaths) {
      expect(resolveGlobalSearchRouteContext(path)).toEqual({
        type: "thisList",
        listHref: path,
      });
    }
  });

  it("sortiert ROUTE_RULES nach Prefix-Länge absteigend", () => {
    for (let i = 1; i < ROUTE_RULES.length; i++) {
      expect(ROUTE_RULES[i - 1].prefix.length).toBeGreaterThanOrEqual(ROUTE_RULES[i].prefix.length);
    }
  });

  it("mappt Vertrieb-Hub-Tabs (z. B. offers) auf den passenden Kind-Chip", () => {
    expect(
      resolveGlobalSearchRouteContext(
        "/dashboard/finance/sales",
        new URLSearchParams("tab=offers"),
      ),
    ).toEqual({ type: "kind", kind: "offer" });
    expect(
      resolveGlobalSearchRouteContext(
        "/dashboard/finance/sales",
        new URLSearchParams("tab=orders"),
      ),
    ).toEqual({ type: "kind", kind: "order" });
    expect(
      resolveGlobalSearchRouteContext(
        "/dashboard/finance/sales",
        new URLSearchParams("tab=leads"),
      ),
    ).toEqual({ type: "kind", kind: "lead" });
    expect(
      resolveGlobalSearchRouteContext(
        "/dashboard/finance/sales",
        new URLSearchParams("tab=deliveryNotes"),
      ),
    ).toEqual({ type: "kind", kind: "delivery_note" });
  });

  it("mappt Hub-Tabs ohne Index auf thisList mit Hub-Pfad", () => {
    expect(
      resolveGlobalSearchRouteContext(
        "/dashboard/finance/sales",
        new URLSearchParams("tab=dunning"),
      ),
    ).toEqual({ type: "thisList", listHref: "/dashboard/finance/sales" });
    expect(
      resolveGlobalSearchRouteContext(
        "/dashboard/finance/sales",
        new URLSearchParams("tab=openItems"),
      ),
    ).toEqual({ type: "thisList", listHref: "/dashboard/finance/sales" });
  });

  it("mappt Partner- und Lager-Hub-Tabs", () => {
    expect(
      resolveGlobalSearchRouteContext(
        "/dashboard/finance/partners",
        new URLSearchParams("tab=customers"),
      ),
    ).toEqual({ type: "kind", kind: "customer" });
    expect(
      resolveGlobalSearchRouteContext(
        "/dashboard/inventory",
        new URLSearchParams("tab=articles"),
      ),
    ).toEqual({ type: "kind", kind: "article" });
    expect(
      resolveGlobalSearchRouteContext(
        "/dashboard/inventory",
        new URLSearchParams("tab=stock"),
      ),
    ).toEqual({ type: "thisList", listHref: "/dashboard/inventory" });
  });

  it("gibt none für Hub ohne Tab; Pipeline nutzt Diese Liste", () => {
    expect(resolveGlobalSearchRouteContext("/dashboard/finance/sales")).toEqual({
      type: "none",
    });
    expect(
      resolveGlobalSearchRouteContext(
        "/dashboard/finance/sales",
        new URLSearchParams("tab=pipeline"),
      ),
    ).toEqual({ type: "thisList", listHref: "/dashboard/finance/sales" });
  });

  it("mappt die Projektakte auf type project", () => {
    const ID = "11111111-1111-4111-8111-111111111111";
    expect(resolveGlobalSearchRouteContext(`/dashboard/projects/${ID}`)).toEqual({
      type: "project",
      projectId: ID,
    });
    expect(
      resolveGlobalSearchRouteContext(
        `/dashboard/projects/${ID}`,
        new URLSearchParams("tab=dateien"),
      ),
    ).toEqual({ type: "project", projectId: ID });
  });

  it("lässt Projektlisten unverändert kind/thisList", () => {
    expect(resolveGlobalSearchRouteContext("/dashboard/projects/list")).toEqual({
      type: "kind",
      kind: "project",
    });
    expect(resolveGlobalSearchRouteContext("/dashboard/projects/members")).toEqual({
      type: "thisList",
      listHref: "/dashboard/projects/members",
    });
  });
});
