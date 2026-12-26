/** @vitest-environment jsdom */

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FinanceDunningCreateDialog } from "@/components/finance/create/FinanceVertriebCreateDialogs";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: () => null,
}));

describe("FinanceDunningCreateDialog fee hint", () => {
  it("macht klar, dass die Mahngebühr ein Betrag ist, kein Prozent", () => {
    expect(de.financeDunning.feeAmountHint).toMatch(/Betrag/i);
    expect(de.financeDunning.feeAmountHint).toMatch(/nicht Prozent/i);

    render(
      <I18nProvider locale="de" messages={de}>
        <FinanceDunningCreateDialog
          open
          onOpenChange={() => {}}
          options={{ customers: [], invoices: [] }}
        />
      </I18nProvider>,
    );

    expect(screen.getByText(de.financeDunning.feeAmountHint)).toBeTruthy();
    expect(screen.getByText(de.financeDunning.outstandingHint)).toBeTruthy();
  });
});
