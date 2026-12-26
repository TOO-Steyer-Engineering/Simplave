/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import {
  TenantJoinPanels,
  type TenantJoinPanelsProps,
} from "../TenantJoinPanels";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
  useSimplaveLayout: () => "desktop",
}));

vi.mock("../actions", () => ({
  requestTenantJoinAction: vi.fn(),
  cancelTenantJoinRequestAction: vi.fn(),
  acceptTenantJoinRequestAction: vi.fn(),
  rejectTenantJoinRequestAction: vi.fn(),
  switchActiveTenantAction: vi.fn(),
}));

function renderPanels(props: Partial<TenantJoinPanelsProps> = {}) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <TenantJoinPanels
        otherCompanies={[]}
        incoming={[]}
        roles={[{ id: "hr", name: "hr" }]}
        switchHint={null}
        currentTenantName="Musterbau Test"
        {...props}
      />
    </I18nProvider>,
  );
}

describe("TenantJoinPanels", () => {
  it("zeigt ohne Gate-Daten keine Zusatzabschnitte", () => {
    renderPanels();
    expect(screen.queryByText("Weitere Firmen dieser Installation")).toBeNull();
    expect(screen.queryByText("Offene Anfragen")).toBeNull();
  });

  it("bietet Anfrage stellen und Zurückziehen", () => {
    renderPanels({
      otherCompanies: [
        {
          tenantId: "t-b",
          tenantName: "Musterbau Test",
          hasPendingRequest: false,
          pendingRequestId: null,
        },
        {
          tenantId: "t-d",
          tenantName: "DEMOCompany",
          hasPendingRequest: true,
          pendingRequestId: "req-d",
        },
      ],
    });
    expect(screen.getByText("Weitere Firmen dieser Installation")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Anfrage stellen" })).toBeTruthy();
    expect(screen.getByText("Anfrage offen")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Zurückziehen" })).toBeTruthy();
  });

  it("öffnet den Rollen-Dialog beim Annehmen", () => {
    renderPanels({
      incoming: [
        {
          requestId: "r1",
          requesterId: "u-max",
          requesterDisplayName: "Max Mustermann",
          requesterEmail: "max@example.com",
        },
      ],
    });
    fireEvent.click(screen.getByRole("button", { name: "Annehmen" }));
    expect(screen.getByText("Rolle festlegen")).toBeTruthy();
    expect(screen.getByText("hr")).toBeTruthy();
  });
});
