/** @vitest-environment jsdom */

import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FinanceSteeringSingleViewFiltersSection } from "../FinanceSteeringSingleViewFiltersSection";
import {
  FINANCE_STEERING_A7_ENTRY,
  FINANCE_STEERING_LAST_APPLIED_SCHEMA_VERSION,
  FINANCE_STEERING_LAST_APPLIED_STORAGE_KEY,
} from "@/lib/finance/finance-steering-single-view-defaulting";
import type { FinanceSteeringOrgPresetRowDTO } from "@/lib/finance/finance-steering-org-presets";
import { Routes } from "@/lib/routes";
import {
  buildTestFinanceSteeringFilterLabels,
  buildTestSteeringQuery,
  testQuerySignatureFor,
} from "./finance-steering-single-view-filters-test-harness";

const h = vi.hoisted(() => {
  const mockPush = vi.fn();
  const mockRefresh = vi.fn();
  const mockGetSearch = vi.fn();

  const mockT = vi.fn((key: string, vars?: Record<string, string>): string => {
    if (vars?.name) {
      if (key.startsWith("finance.")) {
        return `i18n_body|${key}|name=${vars.name}`;
      }
      return `tpl|${key}|name=${vars.name}`;
    }
    if (vars?.date) {
      return `tpl|${key}|date=${vars.date}`;
    }
    if (vars?.count !== undefined) {
      return `tpl|${key}|count=${vars.count}`;
    }
    if (vars?.label) {
      return `tpl|${key}|label=${vars.label}`;
    }
    if (key.startsWith("SV_") && !key.includes(".")) {
      return key;
    }
    if (key.startsWith("finance.steeringSingleView.savedViews.presets.")) {
      const leaf = key.split(".").pop() ?? key;
      return `PRESET_BTN|${leaf}`;
    }
    const leaf = key.split(".").pop() ?? key;
    return `i18n|${leaf}`;
  });

  return { mockPush, mockRefresh, mockGetSearch, mockT };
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
  getFinanceSteeringSavedViewSearchString: (id: string) => h.mockGetSearch(id),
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

const recommendedOrgRow: FinanceSteeringOrgPresetRowDTO = {
  id: "bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb",
  scope: "tenant",
  name: "OrgRecAlpha",
  updatedAt: "2026-01-01T00:00:00.000Z",
  createdAt: "2026-01-01T00:00:00.000Z",
  querySignature: "sig-rec",
  isArchived: false,
  isRecommended: true,
  createdBySelf: false,
  usageApplyCount: 0,
  usageLastAppliedAt: null,
  isArchiveCandidate: false,
  archiveCandidateMarkedAt: null,
};

describe("FinanceSteeringSingleViewFiltersSection — A7b polish flows", () => {
  const labels = buildTestFinanceSteeringFilterLabels();
  const baseQuery = buildTestSteeringQuery("tenant_default");
  const baseSig = testQuerySignatureFor(baseQuery);

  function renderSection(
    overrides: Partial<{
      a7EntrySignal: string;
      comparisonBlockedReasonKey: string;
      orgPresets: FinanceSteeringOrgPresetRowDTO[];
    }> = {}
  ) {
    return render(
      <FinanceSteeringSingleViewFiltersSection
        query={baseQuery}
        customers={[]}
        projects={[]}
        labels={labels}
        savedViews={[]}
        orgPresets={overrides.orgPresets ?? []}
        orgPresetCaps={{
          canCreateTenant: false,
          canCreateTeam: false,
          canManageRecommended: false,
          canInstallTemplates: false,
        }}
        showOrgGovernancePanel={false}
        comparisonBlockedReasonKey={overrides.comparisonBlockedReasonKey}
        a7EntrySignal={overrides.a7EntrySignal ?? ""}
      />
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
    h.mockGetSearch.mockResolvedValue({ searchString: "" });
    sessionStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it("trust list shows org_recommended entry copy", () => {
    renderSection({ a7EntrySignal: FINANCE_STEERING_A7_ENTRY.ORG_RECOMMENDED });
    fireEvent.click(screen.getByText("SV_TRUST_DETAILS"));
    expect(screen.getByText("A7_ENTRY_ORG_REC")).toBeTruthy();
  });

  it("trust list shows dashboard_context entry copy", () => {
    renderSection({ a7EntrySignal: FINANCE_STEERING_A7_ENTRY.DASHBOARD_CONTEXT });
    fireEvent.click(screen.getByText("SV_TRUST_DETAILS"));
    expect(screen.getByText("A7_ENTRY_DASH")).toBeTruthy();
  });

  it("blocked comparison with a7 signal prefixes recommendedCompareBlocked", () => {
    renderSection({
      a7EntrySignal: FINANCE_STEERING_A7_ENTRY.ORG_RECOMMENDED,
      comparisonBlockedReasonKey: "finance.steeringSingleView.compare.blocked.invalidDateRange",
    });
    fireEvent.click(screen.getByText("SV_TRUST_DETAILS"));
    const items = screen.getAllByRole("listitem");
    const blockedLi = items.find(
      (li) => li.textContent?.includes("A7_REC_BLOCKED") && li.textContent?.includes("invalidDateRange")
    );
    expect(blockedLi).toBeTruthy();
  });

  it("starter, org and personal zones are distinguishable by headings and hints", () => {
    renderSection({ orgPresets: [recommendedOrgRow] });
    expect(screen.getByTestId("finance-steering-saved-views-tab-starter")).toBeTruthy();
    expect(screen.getByTestId("finance-steering-saved-views-tab-org")).toBeTruthy();
    expect(screen.getByTestId("finance-steering-saved-views-tab-personal")).toBeTruthy();

    fireEvent.click(screen.getByTestId("finance-steering-saved-views-tab-starter"));
    expect(screen.getByText("SV_STARTER_HINT")).toBeTruthy();

    fireEvent.click(screen.getByTestId("finance-steering-saved-views-tab-org"));
    expect(screen.getByText("A7_ORG_REC_HEAD")).toBeTruthy();
    expect(screen.getByText("A7_ORG_REC_SUB")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "OrgRecAlpha" }).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByTestId("finance-steering-saved-views-tab-personal"));
    expect(screen.getByText("SV_PERSONAL_HINT")).toBeTruthy();
  });

  it("last applied: resume pushes stored search string; forget clears session only", async () => {
    const storedSearch = "from=2025-06-01&to=2025-06-30&preset=custom";
    sessionStorage.setItem(
      FINANCE_STEERING_LAST_APPLIED_STORAGE_KEY,
      JSON.stringify({
        v: FINANCE_STEERING_LAST_APPLIED_SCHEMA_VERSION,
        searchString: storedSearch,
        sig: `${baseSig}-other`,
        label: "Prior run",
        kind: "manual",
        at: Date.now(),
      })
    );

    renderSection();

    await waitFor(() => {
      expect(screen.queryByText(/Prior run/)).not.toBeNull();
    });
    expect(screen.getByText("A7_LAST_SESSION_HINT")).toBeTruthy();

    const resume = screen.getByRole("button", { name: "A7_RESUME_ARIA" });
    await act(async () => {
      fireEvent.click(resume);
    });
    expect(h.mockPush).toHaveBeenCalledWith(`${Routes.finance.steering}?${storedSearch}`);

    const forget = screen.getByRole("button", { name: "A7_FORGET_ARIA" });
    await act(async () => {
      fireEvent.click(forget);
    });
    expect(sessionStorage.getItem(FINANCE_STEERING_LAST_APPLIED_STORAGE_KEY)).toBeNull();
  });
});
