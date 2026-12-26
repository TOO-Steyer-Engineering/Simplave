/** @vitest-environment jsdom */

import React from "react";
import { render, screen, fireEvent, waitFor, act, within } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FinanceSteeringSingleViewFiltersSection } from "../FinanceSteeringSingleViewFiltersSection";
import { FINANCE_STEERING_STARTER_PRESETS } from "@/lib/finance/finance-steering-saved-view-presets";
import {
  normalizeFinanceSteeringSingleViewQuery,
  serializeFinanceSteeringSingleViewQuery,
} from "@/lib/finance/finance-steering-single-view-query";
import { Routes } from "@/lib/routes";
import { FINANCE_STEERING_A9_WL_PARAM } from "@/lib/finance/finance-steering-watchlist-navigation";
import {
  buildTestFinanceSteeringFilterLabels,
  buildTestSteeringQuery,
  FINANCE_STEERING_APPLY_SESSION_KEY,
  testQuerySignatureFor,
  testSavedViewRow,
  TEST_STEERING_SAVED_VIEW_ID,
} from "./finance-steering-single-view-filters-test-harness";

const h = vi.hoisted(() => {
  const mockPush = vi.fn();
  const mockRefresh = vi.fn();
  const mockCreate = vi.fn();
  const mockDelete = vi.fn();
  const mockUpdate = vi.fn();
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
    if (key === "finance.steeringSingleView.savedViews.errorNotFound") {
      return "E_NOT_FOUND";
    }
    if (key === "api.errors.unauthorized") return "E_UNAUTHORIZED";
    if (key === "api.errors.forbidden") return "E_FORBIDDEN";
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

  return { mockPush, mockRefresh, mockCreate, mockDelete, mockUpdate, mockGetSearch, mockT };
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
  createFinanceSteeringSavedView: (args: { name: string; query: unknown }) => h.mockCreate(args),
  deleteFinanceSteeringSavedView: (id: string) => h.mockDelete(id),
  updateFinanceSteeringSavedView: (args: { id: string; name?: string; query?: unknown }) =>
    h.mockUpdate(args),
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

describe("FinanceSteeringSingleViewFiltersSection — A5c Saved Views UI", () => {
  const labels = buildTestFinanceSteeringFilterLabels();
  const baseQuery = buildTestSteeringQuery("tenant_default");
  const baseSig = testQuerySignatureFor(baseQuery);

  function renderSection(
    overrides: Partial<{
      query: ReturnType<typeof buildTestSteeringQuery>;
      savedViews: ReturnType<typeof testSavedViewRow>[];
      comparisonBlockedReasonKey: string;
      activeWatchlistId: string | null;
      surface: "panel" | "desktop" | "ops";
      orgPresetCaps: {
        canCreateTenant: boolean;
        canCreateTeam: boolean;
        canManageRecommended: boolean;
        canInstallTemplates: boolean;
      };
    }> = {}
  ) {
    return render(
      <FinanceSteeringSingleViewFiltersSection
        surface={overrides.surface}
        query={overrides.query ?? baseQuery}
        customers={[]}
        projects={[]}
        labels={labels}
        savedViews={overrides.savedViews ?? []}
        orgPresets={[]}
        orgPresetCaps={
          overrides.orgPresetCaps ?? {
            canCreateTenant: false,
            canCreateTeam: false,
            canManageRecommended: false,
            canInstallTemplates: false,
          }
        }
        showOrgGovernancePanel={false}
        comparisonBlockedReasonKey={overrides.comparisonBlockedReasonKey}
        a7EntrySignal=""
        activeWatchlistId={overrides.activeWatchlistId ?? null}
      />
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
    h.mockCreate.mockResolvedValue({});
    h.mockDelete.mockResolvedValue({});
    h.mockUpdate.mockResolvedValue({});
    h.mockGetSearch.mockResolvedValue({ searchString: "" });
    sessionStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  function openSavedViewsTab(tab: "starter" | "personal" | "org") {
    fireEvent.click(screen.getByTestId(`finance-steering-saved-views-tab-${tab}`));
  }

  it("Save: öffnet Formular, validiert leeren Namen (disabled), speichert und zeigt Erfolgs-Banner", async () => {
    h.mockCreate.mockResolvedValue({ id: TEST_STEERING_SAVED_VIEW_ID });
    renderSection();

    openSavedViewsTab("personal");
    fireEvent.click(screen.getByRole("button", { name: labels.savedViews.saveButton }));

    const submit = screen.getByRole("button", { name: labels.savedViews.saveSubmit });
    expect((submit as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText(labels.savedViews.savePlaceholder), {
      target: { value: "  My view  " },
    });
    expect((submit as HTMLButtonElement).disabled).toBe(false);

    await act(async () => {
      fireEvent.click(submit);
    });

    await waitFor(() => {
      expect(h.mockCreate).toHaveBeenCalledWith({
        name: "My view",
        query: normalizeFinanceSteeringSingleViewQuery(baseQuery),
      });
    });
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain(labels.savedViews.saveSuccess);
    });
    expect(h.mockRefresh).toHaveBeenCalled();
  });

  it("Save: zeigt Submitting-Label während langsamer Action", async () => {
    h.mockCreate.mockImplementation(
      () => new Promise<{ id: string }>((resolve) => setTimeout(() => resolve({ id: TEST_STEERING_SAVED_VIEW_ID }), 60))
    );
    renderSection();
    openSavedViewsTab("personal");
    fireEvent.click(screen.getByRole("button", { name: labels.savedViews.saveButton }));
    fireEvent.change(screen.getByLabelText(labels.savedViews.savePlaceholder), {
      target: { value: "Slow" },
    });
    const submit = screen.getByRole("button", { name: labels.savedViews.saveSubmit });
    await act(async () => {
      fireEvent.click(submit);
    });
    expect((screen.getByRole("button", { name: labels.savedViews.saveSubmitting }) as HTMLButtonElement).disabled).toBe(
      true
    );
    await waitFor(() => expect(h.mockCreate).toHaveBeenCalled());
  });

  it("Apply: lädt Search-String, navigiert nur über kanonischen Serializer", async () => {
    const storedQ = normalizeFinanceSteeringSingleViewQuery({
      ...baseQuery,
      dateFrom: "2026-02-01",
      dateTo: "2026-02-28",
    });
    const searchString = serializeFinanceSteeringSingleViewQuery(storedQ).toString();
    h.mockGetSearch.mockResolvedValue({ searchString });

    const row = testSavedViewRow({
      id: TEST_STEERING_SAVED_VIEW_ID,
      name: "Applied row",
      querySignature: "unused-for-apply",
    });
    renderSection({ savedViews: [row] });

    openSavedViewsTab("personal");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Applied row" }));
    });

    await waitFor(() => {
      expect(h.mockGetSearch).toHaveBeenCalledWith(TEST_STEERING_SAVED_VIEW_ID);
    });
    const expectedUrl = `${Routes.finance.steering}?${searchString}`;
    await waitFor(() => {
      expect(h.mockPush).toHaveBeenCalledWith(expectedUrl);
    });
    const raw = sessionStorage.getItem(FINANCE_STEERING_APPLY_SESSION_KEY);
    expect(raw).toBeTruthy();
    const ctx = JSON.parse(raw ?? "{}") as { kind?: string; id?: string; name?: string; sig?: string };
    expect(ctx.kind).toBe("saved");
    expect(ctx.id).toBe(TEST_STEERING_SAVED_VIEW_ID);
    expect(ctx.name).toBe("Applied row");
    expect(ctx.sig).toBe(testQuerySignatureFor(storedQ));
  });

  it("Apply: Fehler von getFinanceSteeringSavedViewSearchString bleibt sichtbar (alert)", async () => {
    h.mockGetSearch.mockResolvedValue({ searchString: "", error: "not_found" });
    const row = testSavedViewRow({
      id: TEST_STEERING_SAVED_VIEW_ID,
      name: "Missing",
      querySignature: baseSig,
    });
    renderSection({ savedViews: [row] });

    openSavedViewsTab("personal");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Missing" }));
    });

    await waitFor(() => {
      const alert = screen.getByRole("alert");
      expect(alert.textContent).toMatch(/E_NOT_FOUND|SV_LOAD_ERROR/);
    });
  });

  it("Apply: während hängendem getSearch sind Starter-Presets deaktiviert (Loading-Zustand)", async () => {
    let releaseResolve!: (v: { searchString: string }) => void;
    const pending = new Promise<{ searchString: string }>((resolve) => {
      releaseResolve = resolve;
    });
    h.mockGetSearch.mockImplementation(() => pending);
    const row = testSavedViewRow({
      id: TEST_STEERING_SAVED_VIEW_ID,
      name: "Slow apply",
      querySignature: baseSig,
    });
    renderSection({ savedViews: [row] });

    openSavedViewsTab("personal");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Slow apply" }));
    });
    openSavedViewsTab("starter");
    await waitFor(() => {
      expect(
        (screen.getByRole("button", { name: "PRESET_BTN|openReceivablesCurrent" }) as HTMLButtonElement).disabled
      ).toBe(true);
    });
    await act(async () => {
      releaseResolve({ searchString: serializeFinanceSteeringSingleViewQuery(baseQuery).toString() });
    });
    await waitFor(() => expect(h.mockPush).toHaveBeenCalled());
    await waitFor(() => {
      expect(
        (screen.getByRole("button", { name: "PRESET_BTN|openReceivablesCurrent" }) as HTMLButtonElement).disabled
      ).toBe(false);
    });
  });

  it("Rename: Dialog, Update mit Name, Erfolg-Banner", async () => {
    h.mockUpdate.mockResolvedValue({});
    const row = testSavedViewRow({
      id: TEST_STEERING_SAVED_VIEW_ID,
      name: "Old",
      querySignature: baseSig,
    });
    renderSection({ savedViews: [row] });

    openSavedViewsTab("personal");
    fireEvent.click(screen.getByRole("button", { name: `${labels.savedViews.renameActionLabel}: Old` }));

    const dialog = await screen.findByRole("dialog");
    within(dialog).getByText(labels.savedViews.renameDialogTitle);

    fireEvent.change(within(dialog).getByLabelText(labels.savedViews.renameDialogLabel), {
      target: { value: "NewName" },
    });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: labels.savedViews.renameDialogConfirm }));
    });

    await waitFor(() => {
      expect(h.mockUpdate).toHaveBeenCalledWith({ id: TEST_STEERING_SAVED_VIEW_ID, name: "NewName" });
    });
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain(labels.savedViews.renameSuccess);
    });
  });

  it("Rename: Bestätigen disabled bei unverändertem Namen", async () => {
    const row = testSavedViewRow({
      id: TEST_STEERING_SAVED_VIEW_ID,
      name: "Same",
      querySignature: baseSig,
    });
    renderSection({ savedViews: [row] });
    openSavedViewsTab("personal");
    fireEvent.click(screen.getByRole("button", { name: `${labels.savedViews.renameActionLabel}: Same` }));
    const dialog = await screen.findByRole("dialog");
    const confirmBtn = within(dialog).getByRole("button", { name: labels.savedViews.renameDialogConfirm });
    expect((confirmBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it("Delete: Dialog mit Body, löscht und zeigt Erfolg", async () => {
    h.mockDelete.mockResolvedValue({});
    const row = testSavedViewRow({
      id: TEST_STEERING_SAVED_VIEW_ID,
      name: "Gone",
      querySignature: baseSig,
    });
    renderSection({ savedViews: [row] });

    openSavedViewsTab("personal");
    fireEvent.click(screen.getByRole("button", { name: `${labels.savedViews.deleteActionLabel}: Gone` }));
    await screen.findByText(labels.savedViews.deleteDialogTitle);
    expect(
      screen.getByText(`i18n_body|finance.steeringSingleView.savedViews.deleteDialogBody|name=Gone`)
    ).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: labels.savedViews.deleteDialogConfirm }));
    });

    await waitFor(() => {
      expect(h.mockDelete).toHaveBeenCalledWith(TEST_STEERING_SAVED_VIEW_ID);
    });
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain(labels.savedViews.deleteSuccess);
    });
    expect(screen.queryByRole("button", { name: "Gone" })).toBeNull();
  });

  it("Overwrite: Select, Dialog-Body, Update nur mit kanonischem Query", async () => {
    h.mockUpdate.mockResolvedValue({});
    const row = testSavedViewRow({
      id: TEST_STEERING_SAVED_VIEW_ID,
      name: "Target",
      querySignature: baseSig,
    });
    renderSection({ savedViews: [row] });

    openSavedViewsTab("personal");
    expect((screen.getByRole("button", { name: labels.savedViews.updateButton }) as HTMLButtonElement).disabled).toBe(
      true
    );

    fireEvent.change(screen.getByLabelText(labels.savedViews.updateLabel), {
      target: { value: TEST_STEERING_SAVED_VIEW_ID },
    });
    expect((screen.getByRole("button", { name: labels.savedViews.updateButton }) as HTMLButtonElement).disabled).toBe(
      false
    );

    fireEvent.click(screen.getByRole("button", { name: labels.savedViews.updateButton }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(`i18n_body|finance.steeringSingleView.savedViews.overwriteDialogBody|name=Target`)
    ).toBeTruthy();

    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: labels.savedViews.overwriteDialogConfirm }));
    });

    await waitFor(() => {
      expect(h.mockUpdate).toHaveBeenCalledWith({
        id: TEST_STEERING_SAVED_VIEW_ID,
        query: normalizeFinanceSteeringSingleViewQuery(baseQuery),
      });
    });
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain(labels.savedViews.updateSuccess);
    });
  });

  it("Apply: behält a9_wl bei manuellem Anwenden", async () => {
    renderSection({ activeWatchlistId: "44444444-4444-4444-8444-444444444444" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: labels.apply }));
    });
    const n = normalizeFinanceSteeringSingleViewQuery(baseQuery);
    const sp = serializeFinanceSteeringSingleViewQuery(n);
    sp.set(FINANCE_STEERING_A9_WL_PARAM, "44444444-4444-4444-8444-444444444444");
    const expected = `${Routes.finance.steering}?${sp.toString()}`;
    await waitFor(() => {
      expect(h.mockPush).toHaveBeenCalledWith(expected);
    });
  });

  it("Starter-Preset: behält a9_wl bei Apply", async () => {
    renderSection({ activeWatchlistId: "44444444-4444-4444-8444-444444444444" });
    const p0 = FINANCE_STEERING_STARTER_PRESETS[0];
    const presetBtn = screen.getByRole("button", {
      name: `PRESET_BTN|${p0.labelKey.split(".").pop()}`,
    });
    await act(async () => {
      fireEvent.click(presetBtn);
    });
    const n = normalizeFinanceSteeringSingleViewQuery(p0.query);
    const sp = serializeFinanceSteeringSingleViewQuery(n);
    sp.set(FINANCE_STEERING_A9_WL_PARAM, "44444444-4444-4444-8444-444444444444");
    const expected = `${Routes.finance.steering}?${sp.toString()}`;
    await waitFor(() => {
      expect(h.mockPush).toHaveBeenCalledWith(expected);
    });
  });

  it("Gespeicherte Ansicht: behält a9_wl bei Apply", async () => {
    const watchlistId = "44444444-4444-4444-8444-444444444444";
    const row = testSavedViewRow({
      id: TEST_STEERING_SAVED_VIEW_ID,
      name: "MyView",
      querySignature: baseSig,
    });
    const n = normalizeFinanceSteeringSingleViewQuery(baseQuery);
    h.mockGetSearch.mockResolvedValue({
      searchString: serializeFinanceSteeringSingleViewQuery(n).toString(),
    });
    renderSection({ savedViews: [row], activeWatchlistId: watchlistId });
    openSavedViewsTab("personal");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "MyView" }));
    });
    const sp = serializeFinanceSteeringSingleViewQuery(n);
    sp.set(FINANCE_STEERING_A9_WL_PARAM, watchlistId);
    const expected = `${Routes.finance.steering}?${sp.toString()}`;
    await waitFor(() => {
      expect(h.mockPush).toHaveBeenCalledWith(expected);
    });
  });

  it("Starter-Preset: push nutzt normalize + serialize (keine zweite Semantik)", async () => {
    renderSection();
    const p0 = FINANCE_STEERING_STARTER_PRESETS[0];
    const presetBtn = screen.getByRole("button", {
      name: `PRESET_BTN|${p0.labelKey.split(".").pop()}`,
    });
    await act(async () => {
      fireEvent.click(presetBtn);
    });
    const n = normalizeFinanceSteeringSingleViewQuery(p0.query);
    const expected = `${Routes.finance.steering}?${serializeFinanceSteeringSingleViewQuery(n).toString()}`;
    await waitFor(() => {
      expect(h.mockPush).toHaveBeenCalledWith(expected);
    });
    const raw = sessionStorage.getItem(FINANCE_STEERING_APPLY_SESSION_KEY);
    expect(raw).toBeTruthy();
    const ctx = JSON.parse(raw ?? "{}") as { kind?: string; sig?: string };
    expect(ctx.kind).toBe("preset");
    expect(ctx.sig).toBe(testQuerySignatureFor(n));
  });

  it("Trust: SessionStorage Apply (saved) zeigt Personal-Badge und angewendeten Text", async () => {
    sessionStorage.setItem(
      FINANCE_STEERING_APPLY_SESSION_KEY,
      JSON.stringify({
        kind: "saved",
        id: TEST_STEERING_SAVED_VIEW_ID,
        name: "FromSession",
        sig: baseSig,
      })
    );
    const row = testSavedViewRow({
      id: TEST_STEERING_SAVED_VIEW_ID,
      name: "FromSession",
      querySignature: baseSig,
    });
    renderSection({ savedViews: [row] });

    await waitFor(() => {
      expect(screen.getByText(labels.savedViews.statusPersonalView)).toBeTruthy();
    });
    expect(screen.getByText(`tpl|${labels.savedViews.appliedSaved}|name=FromSession`)).toBeTruthy();
    expect(screen.getByText(labels.savedViews.trustUrlSource)).toBeTruthy();
  });

  it("Trust: Drift zeigt Partial-Badge und Drift-Hinweis (Konflikt sichtbar)", async () => {
    sessionStorage.setItem(
      FINANCE_STEERING_APPLY_SESSION_KEY,
      JSON.stringify({
        kind: "saved",
        id: TEST_STEERING_SAVED_VIEW_ID,
        name: "Drift",
        sig: baseSig,
      })
    );
    const row = testSavedViewRow({
      id: TEST_STEERING_SAVED_VIEW_ID,
      name: "Drift",
      querySignature: "sig-not-matching-url",
    });
    renderSection({ savedViews: [row] });

    await waitFor(() => {
      expect(screen.getByText(labels.savedViews.statusPartial)).toBeTruthy();
    });
    expect(screen.getByText(labels.savedViews.trustSavedDrift)).toBeTruthy();
    expect(screen.queryByText(labels.savedViews.statusMatchesStored)).toBeNull();
  });

  it("Trust: ungültige gespeicherte Payload-Zeile (leere Signatur) zeigt Invalid-Hinweis und Partial", async () => {
    sessionStorage.setItem(
      FINANCE_STEERING_APPLY_SESSION_KEY,
      JSON.stringify({
        kind: "saved",
        id: TEST_STEERING_SAVED_VIEW_ID,
        name: "Bad",
        sig: baseSig,
      })
    );
    const row = testSavedViewRow({
      id: TEST_STEERING_SAVED_VIEW_ID,
      name: "Bad",
      querySignature: "",
    });
    renderSection({ savedViews: [row] });

    await waitFor(() => {
      expect(screen.getByText(labels.savedViews.invalidStoredPayload)).toBeTruthy();
    });
    expect(screen.getByText(labels.savedViews.statusPartial)).toBeTruthy();
  });

  it("Trust: exakte URL-Signatur zeigt Matches-Stored und Exact-Hinweis", async () => {
    sessionStorage.setItem(
      FINANCE_STEERING_APPLY_SESSION_KEY,
      JSON.stringify({
        kind: "saved",
        id: TEST_STEERING_SAVED_VIEW_ID,
        name: "Aligned",
        sig: baseSig,
      })
    );
    const row = testSavedViewRow({
      id: TEST_STEERING_SAVED_VIEW_ID,
      name: "Aligned",
      querySignature: baseSig,
    });
    renderSection({ savedViews: [row] });

    await waitFor(() => {
      expect(screen.getByText(labels.savedViews.statusMatchesStored)).toBeTruthy();
    });
    expect(screen.getByText(labels.savedViews.trustSavedExact)).toBeTruthy();
  });

  it("Trust: blockedReasonKey rendert Blocked-Badge und erklärenden Listenpunkt", () => {
    const blockedKey = "finance.steeringSingleView.compare.blocked.metricVsNeedsSecondary";
    renderSection({ comparisonBlockedReasonKey: blockedKey });

    expect(screen.getByText(labels.savedViews.statusBlocked)).toBeTruthy();
    const items = screen.getAllByRole("listitem");
    expect(
      items.some(
        (li) =>
          li.textContent?.includes(labels.savedViews.blockedComparisonNote) &&
          li.textContent?.includes("i18n|metricVsNeedsSecondary")
      )
    ).toBe(true);
  });

  it("Trust: display_currency_mode=document zeigt Document-Mode-Hinweis", () => {
    const qDoc = buildTestSteeringQuery("document");
    renderSection({ query: qDoc });
    expect(screen.getByText(labels.savedViews.documentModeNote)).toBeTruthy();
  });

  it("Status: reine URL ohne Entwurfsänderung zeigt SV_STATUS_URL, nicht Preset/Personal", () => {
    renderSection();
    expect(screen.getByText(labels.savedViews.statusUrlState)).toBeTruthy();
    expect(screen.queryByText(labels.savedViews.statusPreset)).toBeNull();
    expect(screen.queryByText(labels.savedViews.statusPersonalView)).toBeNull();
  });

  it("Status: Entwurfsänderung zeigt Modified-Badge und unsavedEdits (ohne Preset-Badge)", () => {
    renderSection();
    fireEvent.change(screen.getByLabelText(labels.from), { target: { value: "2026-02-01" } });
    expect(screen.getByText(labels.savedViews.statusModified)).toBeTruthy();
    expect(screen.getByText(labels.savedViews.unsavedEdits)).toBeTruthy();
    expect(screen.queryByText(labels.savedViews.statusPreset)).toBeNull();
  });

  it("Status: SessionStorage-Preset zeigt Preset-Badge, nicht URL-only", async () => {
    sessionStorage.setItem(
      FINANCE_STEERING_APPLY_SESSION_KEY,
      JSON.stringify({
        kind: "preset",
        id: "open_receivables_current",
        label: "PresetLabel",
        sig: baseSig,
      })
    );
    renderSection();
    await waitFor(() => {
      expect(screen.getByText(labels.savedViews.statusPreset)).toBeTruthy();
    });
    expect(screen.queryByText(labels.savedViews.statusUrlState)).toBeNull();
    expect(screen.getByText(`tpl|${labels.savedViews.appliedPreset}|label=PresetLabel`)).toBeTruthy();
  });

  it("Feedback-Banner ist dismissbar", async () => {
    h.mockCreate.mockResolvedValue({ id: TEST_STEERING_SAVED_VIEW_ID });
    renderSection();
    openSavedViewsTab("personal");
    fireEvent.click(screen.getByRole("button", { name: labels.savedViews.saveButton }));
    fireEvent.change(screen.getByLabelText(labels.savedViews.savePlaceholder), {
      target: { value: "X" },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: labels.savedViews.saveSubmit }));
    });
    await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: labels.savedViews.feedbackDismiss }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("desktop surface: sichtbare Filterleiste, Mehr-Disclosure, ohne Org-Tab", () => {
    renderSection({
      surface: "desktop",
      orgPresetCaps: {
        canCreateTenant: true,
        canCreateTeam: true,
        canManageRecommended: true,
        canInstallTemplates: true,
      },
    });
    expect(screen.getByTestId("finance-steering-desktop-filters")).toBeTruthy();
    expect(screen.getByText("i18n|moreFilters")).toBeTruthy();
    expect(screen.queryByTestId("finance-steering-saved-views-tab-org")).toBeNull();
    expect(screen.getByText("i18n|opsLink")).toBeTruthy();
    const html = screen.getByTestId("finance-steering-desktop-filters").innerHTML;
    expect(html).toContain("ui-section-muted");
    expect(html).not.toContain("border-indigo");
    expect(html).not.toContain("bg-indigo");
    expect(html).not.toContain("ui-callout-brand");
  });

  it("ops surface: nur gespeicherte Ansichten, keine Datumsleiste", () => {
    renderSection({ surface: "ops" });
    expect(screen.queryByTestId("finance-steering-desktop-filters")).toBeNull();
    expect(screen.queryByLabelText(labels.from)).toBeNull();
    expect(screen.getByTestId("finance-steering-saved-views-tab-starter")).toBeTruthy();
  });
});
