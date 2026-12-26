/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FinanceSteeringA11aDeliveryPreferencesForm } from "@/components/settings/FinanceSteeringA11aDeliveryPreferencesForm";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

const showPersistSuccess = vi.fn();
const showPersistError = vi.fn();

vi.mock("@/app/(main)/settings/app/notifications/actions", () => ({
  saveFinanceSteeringA11aDeliveryPreferences: vi.fn(async () => ({ ok: true })),
}));

vi.mock("@/components/save-state", () => ({
  useSaveFeedback: () => ({
    showPersistSuccess,
    showPersistError,
    dismiss: vi.fn(),
  }),
}));

function renderForm() {
  return render(
    <I18nProvider locale="de" messages={de}>
      <FinanceSteeringA11aDeliveryPreferencesForm
        tenantEmailGovernanceAllowed
        tenantPushGovernanceAllowed
        initialEmailEnabled={false}
        initialFrequency="off"
        initialPushEnabled={false}
        initialPushFrequency="off"
        fromAccounts={[]}
        initialFromEmailAccountId={null}
      />
    </I18nProvider>,
  );
}

describe("FinanceSteeringA11aDeliveryPreferencesForm", () => {
  it("beschriftet den Submit-Button nur mit Speichern", () => {
    renderForm();
    const save = screen.getByRole("button", { name: de.common.save });
    expect(save.getAttribute("type")).toBe("submit");
    expect(save.textContent).toBe(de.common.save);
  });

  it("zeigt die Speichermeldung auch als Toast oben rechts", async () => {
    showPersistSuccess.mockReset();
    renderForm();
    fireEvent.submit(screen.getByRole("button", { name: de.common.save }).closest("form")!);
    await waitFor(() => {
      expect(showPersistSuccess).toHaveBeenCalledWith(de.finance.steeringA11a.settings.saved);
    });
    expect(screen.getByRole("status").textContent).toBe(de.finance.steeringA11a.settings.saved);
  });
});
