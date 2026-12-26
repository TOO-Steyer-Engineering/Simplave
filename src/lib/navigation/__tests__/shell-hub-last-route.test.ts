import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import {
  isPathInShellHub,
  resolveShellHubOpenRoute,
  getShellHubDefinition,
} from "@/lib/navigation/shell-hub-definitions";
import {
  parseShellHubLastRouteCookie,
  resolveShellHubTargetRoute,
} from "@/lib/navigation/shell-hub-last-route";

describe("shell-hub-definitions", () => {
  it("defaults finance.sales to offers when no lastOpenRoute", () => {
    const hub = getShellHubDefinition("finance.sales");
    expect(hub).toBeDefined();
    expect(resolveShellHubOpenRoute(hub!, null)).toBe(Routes.finance.offers);
  });

  it("restores lastOpenRoute within hub scope", () => {
    const hub = getShellHubDefinition("finance.sales")!;
    expect(resolveShellHubOpenRoute(hub, Routes.finance.invoicesCore)).toBe(
      Routes.finance.invoicesCore,
    );
    expect(resolveShellHubOpenRoute(hub, Routes.finance.invoicesCore + "/abc")).toBe(
      Routes.finance.invoicesCore + "/abc",
    );
  });

  it("ignores landing route as lastOpenRoute", () => {
    const hub = getShellHubDefinition("finance.sales")!;
    expect(resolveShellHubOpenRoute(hub, Routes.finance.sales)).toBe(Routes.finance.offers);
  });

  it("matches detail paths under hub tabs", () => {
    const hub = getShellHubDefinition("finance.sales")!;
    expect(isPathInShellHub("/dashboard/finance/finance-core-offers/offer-1", hub)).toBe(true);
  });

  it("rejects legacy projects.reports budget-vs-ist as lastOpenRoute", () => {
    const hub = getShellHubDefinition("projects.reports")!;
    expect(isPathInShellHub(Routes.projects.reportsBudgetVsIst, hub)).toBe(false);
    expect(resolveShellHubOpenRoute(hub, Routes.projects.reportsBudgetVsIst)).toBe(
      Routes.projects.reportsStatus,
    );
  });

  it("does not treat redirect landing as prefix for arbitrary subpaths", () => {
    const hub = getShellHubDefinition("projects.reports")!;
    expect(isPathInShellHub(Routes.projects.reports, hub)).toBe(false);
    expect(isPathInShellHub(Routes.projects.reportsStatus, hub)).toBe(true);
  });

  it("hält Firmen verwalten außerhalb des Company-Hubs", () => {
    const hub = getShellHubDefinition("company")!;
    expect(isPathInShellHub(Routes.company.profile, hub)).toBe(true);
    expect(isPathInShellHub(Routes.company.branding, hub)).toBe(true);
    expect(isPathInShellHub(Routes.settings.company.tenants, hub)).toBe(false);
    expect(resolveShellHubOpenRoute(hub, Routes.settings.company.tenants)).toBe(
      Routes.company.profile,
    );
  });
});

describe("shell-hub-last-route", () => {
  const userId = "user-1";
  const tenantId = "tenant-1";

  it("parses cookie envelope scoped to user and tenant", () => {
    const payload = JSON.stringify({
      u: userId,
      t: tenantId,
      hubs: { "finance.sales": Routes.finance.orders },
    });
    const routes = parseShellHubLastRouteCookie(encodeURIComponent(payload), userId, tenantId);
    expect(routes["finance.sales"]).toBe(Routes.finance.orders);
  });

  it("rejects cookie from another user", () => {
    const payload = JSON.stringify({
      u: "other-user",
      t: tenantId,
      hubs: { "finance.sales": Routes.finance.orders },
    });
    const routes = parseShellHubLastRouteCookie(encodeURIComponent(payload), userId, tenantId);
    expect(routes["finance.sales"]).toBeUndefined();
  });

  it("resolves target from cookie with default fallback", () => {
    const payload = JSON.stringify({
      u: userId,
      t: tenantId,
      hubs: { "finance.sales": Routes.finance.dunning },
    });
    const target = resolveShellHubTargetRoute(
      "finance.sales",
      userId,
      tenantId,
      encodeURIComponent(payload),
    );
    expect(target).toBe(Routes.finance.dunning);
  });

  it("falls back to defaultRoute when cookie empty", () => {
    const target = resolveShellHubTargetRoute("finance.sales", userId, tenantId, null);
    expect(target).toBe(Routes.finance.offers);
  });
});
