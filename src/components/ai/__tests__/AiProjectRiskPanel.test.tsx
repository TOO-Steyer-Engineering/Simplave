/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

import { AiProjectRiskPanel } from "../AiProjectRiskPanel";
import { generateProjectRiskSummary } from "@/lib/ai/generate-project-risk-summary";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/lib/ai/generate-project-risk-summary", () => ({
  generateProjectRiskSummary: vi.fn(),
}));

vi.mock("@/lib/ai/review-actions", () => ({
  reviewAiDraft: vi.fn(),
}));

const generateMock = vi.mocked(generateProjectRiskSummary);

describe("AiProjectRiskPanel", () => {
  beforeEach(() => {
    generateMock.mockReset();
  });

  it("zeigt Bitte warten während der Erzeugung und rendert den Entwurf danach", async () => {
    let resolveGenerate: (value: Awaited<ReturnType<typeof generateProjectRiskSummary>>) => void =
      () => undefined;
    generateMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveGenerate = resolve;
        }),
    );

    render(
      <I18nProvider locale="de" messages={de}>
        <AiProjectRiskPanel drafts={[]} />
      </I18nProvider>,
    );

    expect(screen.getByText("Noch keine KI-Entwürfe vorhanden.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Zusammenfassung erzeugen" }));

    await waitFor(() => {
      expect(screen.getAllByText("Bitte warten…").length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.queryByText("Noch keine KI-Entwürfe vorhanden.")).toBeNull();

    resolveGenerate({
      ok: true,
      draftId: "d1",
      draft: {
        id: "d1",
        scope: "project_risk",
        output: "Risiko: Meilenstein X überfällig.",
        status: "pending",
        model: "local",
        createdAt: "2026-09-11T08:00:00.000Z",
        entityLabel: null,
        entityId: null,
        dunningLevel: null,
      },
    });

    await waitFor(() => {
      expect(screen.getByText("Risiko: Meilenstein X überfällig.")).toBeTruthy();
      expect(screen.getByText("Entwurf erstellt. Bitte prüfen und freigeben.")).toBeTruthy();
    });
  });
});
