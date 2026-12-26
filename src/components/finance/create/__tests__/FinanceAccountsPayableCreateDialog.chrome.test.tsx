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

import { FinanceAccountsPayableCreateDialog } from "@/components/finance/create/FinanceAccountsPayableCreateDialog";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: () => null,
}));

vi.mock("@/app/(main)/dashboard/finance/finance-core-accounts-payable/new/actions", () => ({
  createAccountsPayableFromModal: vi.fn(),
}));

describe("FinanceAccountsPayableCreateDialog chrome", () => {
  it("öffnet als Modal mit voller Belegnummer, 32px-Inputs und füllenden Notizen", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <FinanceAccountsPayableCreateDialog
          open
          onOpenChange={() => {}}
          vendors={[{ id: "v1", name: "Meyer KG", vendor_number: "L-1" }]}
          projects={[]}
        />
      </I18nProvider>,
    );

    expect(document.querySelector(".form-dialog-shell")).toBeTruthy();
    expect(screen.getByText(de.financeAccountsPayable.newEntry)).toBeTruthy();

    const invoiceNumber = screen.getByRole("textbox", {
      name: de.financeAccountsPayable.vendorInvoiceNumber + " *",
    });
    expect(invoiceNumber.closest("label")?.className).toMatch(/lg:col-span-2/);
    expect(invoiceNumber.className).toMatch(/min-h-8/);
    expect(invoiceNumber.className).toContain("border-[color:var(--shell-border-strong)]");

    const amount = document.querySelector('input[type="number"]');
    expect(amount?.className).toMatch(/min-h-8/);
    expect(amount?.className).toMatch(/appearance-none/);

    const notes = document.querySelector("textarea");
    expect(notes?.className).toMatch(/field-sizing-fixed/);
    expect(notes?.className).not.toMatch(/max-h-28/);
    expect(notes?.className).toMatch(/flex-1/);
  });
});
