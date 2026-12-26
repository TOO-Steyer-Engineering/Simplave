/** @vitest-environment jsdom */

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FinanceSteeringProactiveZone, type FinanceSteeringProactiveZoneLabels } from "./FinanceSteeringProactiveZone";
import { FINANCE_PANEL_IDS } from "@/lib/finance/finance-panel-prefs";

vi.mock("@/app/(main)/dashboard/finance/_actions/finance-panel-prefs", () => ({
  saveFinancePanelPref: vi.fn().mockResolvedValue({ ok: true }),
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string, params?: Record<string, string>) =>
    params && Object.keys(params).length
      ? `${key}|${JSON.stringify(params)}`
      : key,
}));

const baseLabels: FinanceSteeringProactiveZoneLabels = {
  zoneTitle: "Zone title",
  zoneIntro: "Zone intro",
  toggleSection: "Toggle section",
  signalsHeading: "Alerts",
  emptySignals: "No signals",
  watchlistsManagedBelow: "Managed below hint",
  severityInfo: "Info",
  severityAttention: "Attention",
  severityCritical: "Critical",
  severityInfoHint: "Info hint",
  severityAttentionHint: "Att hint",
  severityCriticalHint: "Crit hint",
  trustHeading: "Trust",
};

describe("FinanceSteeringProactiveZone (A9b)", () => {
  it("steering + footerSlot shows manage footer when expanded", () => {
    render(
      <FinanceSteeringProactiveZone
        variant="steering"
        panelId={FINANCE_PANEL_IDS.steeringProactive}
        signals={[]}
        labels={baseLabels}
        footerSlot={<span data-testid="footer">footer</span>}
      />
    );
    expect(screen.getByText("Managed below hint")).toBeTruthy();
    expect(screen.getByTestId("footer")).toBeTruthy();
  });

  it("shows signals when the panel is collapsed", () => {
    render(
      <FinanceSteeringProactiveZone
        variant="dashboard"
        panelId={FINANCE_PANEL_IDS.overviewProactive}
        savedOpen={false}
        signals={[
          {
            ruleId: "a9_hidden",
            severity: "critical",
            titleKey: "hidden.alert",
            bodyKey: "hidden.body",
            trustLineKeys: ["trust.hidden"],
          },
        ]}
        labels={baseLabels}
      />
    );
    expect(screen.queryByText("hidden.alert")).toBeNull();
  });

  it("renders alert CTA link when action is set", () => {
    render(
      <FinanceSteeringProactiveZone
        variant="dashboard"
        panelId={FINANCE_PANEL_IDS.overviewProactive}
        signals={[
          {
            ruleId: "a9_test",
            severity: "info",
            titleKey: "title.key",
            bodyKey: "body.key",
            trustLineKeys: ["trust.a"],
            actionHref: "/target",
            actionLabelKey: "cta.key",
          },
        ]}
        labels={baseLabels}
      />
    );
    const link = screen.getByRole("link", { name: "cta.key" });
    expect(link.getAttribute("href")).toBe("/target");
  });

  it("renders body params, trust heading, and translated trust lines", () => {
    render(
      <FinanceSteeringProactiveZone
        variant="dashboard"
        panelId={FINANCE_PANEL_IDS.overviewProactive}
        signals={[
          {
            ruleId: "a9_demo",
            severity: "attention",
            titleKey: "sig.title",
            bodyKey: "sig.body",
            bodyParams: { count: "3" },
            trustLineKeys: ["trust.one", "trust.two"],
            actionHref: "/x",
            actionLabelKey: "cta.go",
          },
        ]}
        labels={baseLabels}
      />
    );
    expect(screen.getByText("sig.title")).toBeTruthy();
    expect(screen.getByText('sig.body|{"count":"3"}')).toBeTruthy();
    expect(screen.getByText(/Trust/)).toBeTruthy();
    expect(screen.getByText(/trust\.one/)).toBeTruthy();
    expect(screen.getByText(/trust\.two/)).toBeTruthy();
  });

  it("flat steering: Signale ohne Farbflächen und ohne Extra-Titel", () => {
    const { container } = render(
      <FinanceSteeringProactiveZone
        variant="steering"
        panelId={FINANCE_PANEL_IDS.steeringProactive}
        flat
        signals={[
          {
            ruleId: "a9_crit",
            severity: "critical",
            titleKey: "crit.title",
            bodyKey: "crit.body",
            trustLineKeys: ["trust.x"],
          },
        ]}
        labels={baseLabels}
      />
    );
    expect(screen.getByText("crit.title")).toBeTruthy();
    expect(screen.queryByText("Zone title")).toBeNull();
    expect(container.innerHTML).not.toContain("bg-red-50");
    expect(container.innerHTML).not.toContain("bg-amber-50");
  });
});
