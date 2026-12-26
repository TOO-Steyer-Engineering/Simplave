/** @vitest-environment jsdom */

import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import type { CrmLeadRow, CrmPipelineStage } from "@/lib/crm/types";

let isMobile = true;

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => isMobile,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/dashboard/crm/pipeline",
}));

vi.mock("../../actions", () => ({
  convertLeadToCustomer: vi.fn(),
  convertLeadToOpportunity: vi.fn(),
  moveLeadStage: vi.fn(async () => ({ ok: true })),
  setLeadOwner: vi.fn(async () => ({ ok: true })),
}));

vi.mock("@/components/crm/LeadCreateDialog", () => ({
  LeadCreateDialog: () => null,
}));

vi.mock("@/components/shell/ShellHeaderInset", () => ({
  ShellHeaderInset: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/shell/ShellPageTitle", () => ({
  ShellPageTitle: ({ title, trailing }: { title?: string; trailing?: ReactNode }) => (
    <>
      {title ? <h1>{title}</h1> : null}
      {trailing}
    </>
  ),
}));

import { PipelineBoardClient } from "../PipelineBoardClient";

const STAGES: CrmPipelineStage[] = [
  {
    id: "stage-1",
    stage_key: "new",
    label: "Neu",
    sort_order: 1,
    is_won: false,
    is_lost: false,
    default_probability: 10,
  },
  {
    id: "stage-2",
    stage_key: "qualified",
    label: "Qualifiziert",
    sort_order: 2,
    is_won: false,
    is_lost: false,
    default_probability: 30,
  },
  {
    id: "stage-3",
    stage_key: "proposal",
    label: "Angebot",
    sort_order: 3,
    is_won: false,
    is_lost: false,
    default_probability: 60,
  },
];

const LEAD: CrmLeadRow = {
  id: "lead-1",
  company: "Muster GmbH",
  contact_name: "Max Mustermann",
  email: "max@muster.de",
  phone: null,
  industry: null,
  location: null,
  owner_user_id: null,
  source: "website",
  priority: "normal",
  stage_id: "stage-1",
  score: 42,
  score_band: "interesting",
  status: "open",
  customer_id: null,
  notes: null,
  inquiry_date: null,
  created_at: "2026-08-20T10:00:00.000Z",
  updated_at: "2026-08-20T10:00:00.000Z",
};

beforeEach(() => {
  isMobile = true;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

function renderPipeline() {
  return render(
    <I18nProvider locale="de" messages={de}>
      <PipelineBoardClient
        stages={STAGES}
        leads={[LEAD]}
        canWrite={false}
        ownerOptions={[]}
        defaultStageId="stage-1"
        defaultOwnerUserId="user-1"
      />
    </I18nProvider>,
  );
}

describe("PipelineBoardClient mobile", () => {
  it("blendet Pipeline-Kennzahlen auf Mobile aus", () => {
    renderPipeline();
    expect(screen.queryByRole("heading", { name: de.crm.pipeline.kpiStripTitle })).toBeNull();
  });

  it("rendert genau eine Pipeline-Spalte und einen Stage-Umschalter", () => {
    const { container } = renderPipeline();

    expect(container.querySelectorAll(".pipeline-column")).toHaveLength(1);
    expect(screen.getByTestId("pipeline-stage-switcher")).toBeTruthy();
    const switcher = screen.getByLabelText(de.crm.pipeline.kpiStages) as HTMLSelectElement;
    expect(switcher.value).toBe("stage-1");
    expect(Array.from(switcher.querySelectorAll("option")).map((option) => option.textContent)).toEqual([
      "Neu (1)",
      "Qualifiziert (0)",
      "Angebot (0)",
    ]);
  });

  it("zeigt auf Desktop alle Spalten ohne Stage-Umschalter", () => {
    isMobile = false;
    const { container } = renderPipeline();

    expect(container.querySelectorAll(".pipeline-column")).toHaveLength(STAGES.length);
    expect(screen.queryByTestId("pipeline-stage-switcher")).toBeNull();
    expect(screen.getByRole("heading", { name: de.crm.pipeline.kpiStripTitle })).toBeTruthy();
  });

  it("öffnet Lead-Details als Modal statt als Vollseite", () => {
    isMobile = false;
    renderPipeline();

    expect(screen.queryByRole("link", { name: de.common.details })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: de.common.details }));
    expect(screen.getByRole("dialog", { name: LEAD.company })).toBeTruthy();
  });
});
