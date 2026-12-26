/** @vitest-environment jsdom */

import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { FinanceSteeringAttentionStrip } from "./FinanceSteeringAttentionStrip";
import type { FinanceSteeringAttentionStripItem } from "./FinanceSteeringAttentionStrip";
import { FINANCE_PANEL_IDS } from "@/lib/finance/finance-panel-prefs";

vi.mock("@/app/(main)/dashboard/finance/_actions/finance-panel-prefs", () => ({
  saveFinancePanelPref: vi.fn().mockResolvedValue({ ok: true }),
}));

const mockAck = vi.fn();
const mockAssign = vi.fn();
const mockUnassign = vi.fn();
const mockComplete = vi.fn();
const mockDismiss = vi.fn();
const mockRestore = vi.fn();
const mockRefresh = vi.fn();

vi.mock("@/app/(main)/dashboard/finance/_actions/finance-steering-a11b-workflow", () => ({
  acknowledgeFinanceSteeringWorkflowSignal: (...a: unknown[]) => mockAck(...a),
  assignFinanceSteeringWorkflowSignal: (...a: unknown[]) => mockAssign(...a),
  unassignFinanceSteeringWorkflowSignal: (...a: unknown[]) => mockUnassign(...a),
  completeFinanceSteeringWorkflowSignal: (...a: unknown[]) => mockComplete(...a),
}));

vi.mock("@/app/(main)/dashboard/finance/_actions/finance-steering-a10-notifications", () => ({
  dismissFinanceSteeringInAppNotification: (...a: unknown[]) => mockDismiss(...a),
  restoreFinanceSteeringInAppNotifications: (...a: unknown[]) => mockRestore(...a),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string, vars?: Record<string, string>) => {
    if (vars && Object.keys(vars).length) {
      let s = key;
      for (const [k, v] of Object.entries(vars)) {
        s = s.replace(`{${k}}`, String(v));
      }
      return s;
    }
    return key;
  },
}));

vi.mock("@/lib/regional/RegionalFormattersContext", () => ({
  useRegionalFormatters: () => ({ dateTime: (iso: string) => `dt:${iso}` }),
}));

const baseItem = (over: Partial<FinanceSteeringAttentionStripItem>): FinanceSteeringAttentionStripItem => ({
  id: "n1",
  title: "T",
  link: "/x",
  createdAt: "2026-01-01T00:00:00.000Z",
  ruleId: "rule_a",
  contextKey: "ck1",
  notificationContext: "overview",
  notificationKind: null,
  workflowItemId: null,
  workflowStatus: null,
  assigneeUserId: null,
  assigneeDisplayName: null,
  ...over,
});

describe("FinanceSteeringAttentionStrip (A11b)", () => {
  beforeEach(() => {
    mockAck.mockReset();
    mockAssign.mockReset();
    mockUnassign.mockReset();
    mockComplete.mockReset();
    mockDismiss.mockReset();
    mockRestore.mockReset();
    mockRefresh.mockReset();
    mockAck.mockResolvedValue({ ok: true });
    mockAssign.mockResolvedValue({ ok: true });
    mockUnassign.mockResolvedValue({ ok: true });
    mockComplete.mockResolvedValue({ ok: true });
    mockDismiss.mockResolvedValue({ ok: true });
    mockRestore.mockResolvedValue({ ok: true });
  });

  it("renders acknowledge and assign when no workflow row exists", () => {
    render(
      <FinanceSteeringAttentionStrip
        panelId={FINANCE_PANEL_IDS.overviewAttention}
        currentUserId="u1"
        items={[baseItem({})]}
      />
    );
    expect(screen.getByRole("button", { name: "finance.steeringA11b.acknowledge" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "finance.steeringA11b.assignToMe" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "finance.steeringA11b.complete" })).toBeNull();
  });

  it("calls acknowledge server action", async () => {
    render(
      <FinanceSteeringAttentionStrip
        panelId={FINANCE_PANEL_IDS.overviewAttention}
        currentUserId="u1"
        items={[baseItem({})]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "finance.steeringA11b.acknowledge" }));
    await waitFor(() => expect(mockAck).toHaveBeenCalledWith("n1"));
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  it("hides primary workflow actions for terminal completed state", () => {
    render(
      <FinanceSteeringAttentionStrip
        panelId={FINANCE_PANEL_IDS.overviewAttention}
        currentUserId="u1"
        items={[
          baseItem({
            workflowItemId: "w1",
            workflowStatus: "completed",
            assigneeUserId: "u1",
          }),
        ]}
      />
    );
    expect(screen.queryByRole("button", { name: "finance.steeringA11b.acknowledge" })).toBeNull();
    expect(screen.queryByRole("button", { name: "finance.steeringA11b.assignToMe" })).toBeNull();
    expect(screen.queryByRole("button", { name: "finance.steeringA11b.complete" })).toBeNull();
    expect(screen.getByRole("button", { name: "finance.steeringA10.attentionStrip.dismiss" })).toBeTruthy();
  });

  it("hides peer assign picker when only the current user is assignable", () => {
    render(
      <FinanceSteeringAttentionStrip
        panelId={FINANCE_PANEL_IDS.overviewAttention}
        currentUserId="u1"
        canAssignToOthers
        assignableUsers={[{ userId: "u1", displayName: "Me" }]}
        items={[baseItem({})]}
      />
    );
    expect(screen.queryByLabelText("finance.steeringA12b.assignSelectLabel")).toBeNull();
  });

  it("shows peer assign menu items when other users are assignable", async () => {
    render(
      <FinanceSteeringAttentionStrip
        panelId={FINANCE_PANEL_IDS.overviewAttention}
        currentUserId="u1"
        canAssignToOthers
        assignableUsers={[
          { userId: "u1", displayName: "Me" },
          { userId: "u2", displayName: "Peer" },
        ]}
        items={[baseItem({})]}
      />
    );
    fireEvent.click(screen.getByLabelText("finance.steeringA12b.assignSelectLabel"));
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "Peer" })).toBeTruthy());
  });

  it("shows restore button after dismiss and restores hidden notifications", async () => {
    render(
      <FinanceSteeringAttentionStrip
        panelId={FINANCE_PANEL_IDS.overviewAttention}
        currentUserId="u1"
        items={[baseItem({ id: "n1" }), baseItem({ id: "n2", title: "Second" })]}
      />
    );
    fireEvent.click(screen.getAllByRole("button", { name: "finance.steeringA10.attentionStrip.dismiss" })[0]!);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "finance.steeringA10.attentionStrip.showHidden" })
      ).toBeTruthy()
    );
    // Der Knopf ist gesperrt, solange das Ausblenden noch läuft.
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: "finance.steeringA10.attentionStrip.showHidden" }) as HTMLButtonElement)
          .disabled
      ).toBe(false)
    );
    fireEvent.click(screen.getByRole("button", { name: "finance.steeringA10.attentionStrip.showHidden" }));
    await waitFor(() => expect(mockRestore).toHaveBeenCalledWith(["n1"]));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "finance.steeringA10.attentionStrip.showHidden" })).toBeNull()
    );
  });
});
