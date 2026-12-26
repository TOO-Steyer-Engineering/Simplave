/** @vitest-environment jsdom */

import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { FinanceSteeringSingleViewFiltersSection } from "../FinanceSteeringSingleViewFiltersSection";
import type { FinanceSteeringOrgPresetRowDTO } from "@/lib/finance/finance-steering-org-presets";
import {
  buildTestFinanceSteeringFilterLabels,
  buildTestSteeringQuery,
} from "./finance-steering-single-view-filters-test-harness";

const h = vi.hoisted(() => {
  const mockPush = vi.fn();
  const mockRefresh = vi.fn();
  const mockT = vi.fn((key: string, vars?: Record<string, string>): string => {
    if (vars?.date) return `tpl|${key}|date=${vars.date}`;
    if (vars?.count !== undefined) return `tpl|${key}|count=${vars.count}`;
    const leaf = key.split(".").pop() ?? key;
    return `i18n|${leaf}`;
  });
  return { mockPush, mockRefresh, mockT };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: h.mockPush,
    refresh: h.mockRefresh,
  }),
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => h.mockT,
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href: string;
  }) => React.createElement("a", { href }, children),
}));

vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: ({
    id,
    value,
    onChange,
    "aria-label": ariaLabel,
  }: {
    id?: string;
    value?: string;
    onChange?: (next: string) => void;
    "aria-label"?: string;
  }) =>
    React.createElement("input", {
      id,
      value: value ?? "",
      "aria-label": ariaLabel,
      onChange: (e: { target: { value: string } }) => onChange?.(e.target.value),
    }),
}));

vi.mock("@/app/(main)/dashboard/finance/_actions/finance-steering-saved-views", () => ({
  createFinanceSteeringSavedView: () => Promise.resolve({}),
  deleteFinanceSteeringSavedView: () => Promise.resolve({}),
  updateFinanceSteeringSavedView: () => Promise.resolve({}),
  getFinanceSteeringSavedViewSearchString: () => Promise.resolve({ searchString: "" }),
  recordFinanceSteeringSavedViewApply: () => Promise.resolve({}),
}));

vi.mock("@/app/(main)/dashboard/finance/_actions/finance-steering-usage-rollups", () => ({
  recordFinanceSteeringUsageRollupEvent: () => Promise.resolve(),
}));

vi.mock("@/app/(main)/dashboard/finance/_actions/finance-steering-org-presets", () => ({
  createFinanceSteeringOrgPreset: () => Promise.resolve({}),
  archiveFinanceSteeringOrgPreset: () => Promise.resolve({}),
  unarchiveFinanceSteeringOrgPreset: () => Promise.resolve({}),
  setFinanceSteeringOrgPresetRecommended: () => Promise.resolve({}),
  setFinanceSteeringOrgPresetArchiveCandidate: () => Promise.resolve({}),
  recordFinanceSteeringOrgPresetApply: () => Promise.resolve({}),
  getFinanceSteeringOrgPresetSearchString: () => Promise.resolve({ searchString: "" }),
  installFinanceSteeringOrgPresetTemplates: () => Promise.resolve({ created: 0, skipped: 0 }),
}));

function orgRow(partial: Partial<FinanceSteeringOrgPresetRowDTO> & Pick<FinanceSteeringOrgPresetRowDTO, "id" | "name">): FinanceSteeringOrgPresetRowDTO {
  return {
    scope: "tenant",
    updatedAt: "2026-01-01T00:00:00.000Z",
    createdAt: "2026-01-01T00:00:00.000Z",
    querySignature: "sig",
    isArchived: false,
    isRecommended: true,
    createdBySelf: false,
    usageApplyCount: 0,
    usageLastAppliedAt: null,
    isArchiveCandidate: false,
    archiveCandidateMarkedAt: null,
    ...partial,
  };
}

describe("FinanceSteeringSingleViewFiltersSection — A8 observability & governance UI", () => {
  const labels = buildTestFinanceSteeringFilterLabels();
  const baseQuery = buildTestSteeringQuery("tenant_default");

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function openSavedViewsTab(tab: "starter" | "personal" | "org") {
    fireEvent.click(screen.getByTestId(`finance-steering-saved-views-tab-${tab}`));
  }

  it("shows recommended order hint when more than one active recommended org preset", () => {
    render(
      <FinanceSteeringSingleViewFiltersSection
        query={baseQuery}
        customers={[]}
        projects={[]}
        labels={labels}
        savedViews={[]}
        orgPresets={[
          orgRow({ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Rec A" }),
          orgRow({ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", name: "Rec B" }),
        ]}
        orgPresetCaps={{
          canCreateTenant: false,
          canCreateTeam: false,
          canManageRecommended: false,
          canInstallTemplates: false,
        }}
        showOrgGovernancePanel={false}
        a7EntrySignal=""
      />
    );
    openSavedViewsTab("org");
    expect(screen.getByText("A8_REC_ORDER_HINT")).toBeTruthy();
  });

  it("renders governance panel when showOrgGovernancePanel and org presets exist", () => {
    render(
      <FinanceSteeringSingleViewFiltersSection
        query={baseQuery}
        customers={[]}
        projects={[]}
        labels={labels}
        savedViews={[]}
        orgPresets={[orgRow({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", name: "Gov One" })]}
        orgPresetCaps={{
          canCreateTenant: true,
          canCreateTeam: false,
          canManageRecommended: true,
          canInstallTemplates: false,
        }}
        showOrgGovernancePanel
        a7EntrySignal=""
      />
    );
    openSavedViewsTab("org");
    fireEvent.click(screen.getByText("GOV_PANEL_TITLE"));
    expect(screen.getByText("GOV_MARK_CANDIDATE")).toBeTruthy();
  });
});
