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

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FinanceInvoiceCreateDialog } from "@/components/finance/create/FinanceVertriebCreateDialogs";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: () => null,
}));

describe("FinanceInvoiceCreateDialog chrome", () => {
  it("legt Rechnungsnr. auf volle Breite und füllt Notizen in die Rest-Höhe", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <FinanceInvoiceCreateDialog open onOpenChange={() => {}} options={{ customers: [] }} />
      </I18nProvider>,
    );

    const numberInput = document.querySelector(
      `input[placeholder="${de.financeInvoices.numberAutoHint}"]`,
    );
    expect(numberInput?.closest("label")?.className).toMatch(/\blg:col-span-2\b/);
    expect(numberInput?.className).toMatch(/\bmin-h-8\b/);
    expect(numberInput?.className).toContain("border-[color:var(--shell-border-strong)]");

    const subject = document.querySelector(
      `input[placeholder="${de.finance.common.subjectPlaceholder}"]`,
    );
    expect(subject?.className).toMatch(/\bmin-h-8\b/);
    expect(subject?.className).toMatch(/\bappearance-none\b/);

    const notes = document.querySelector("textarea");
    expect(notes?.className).toMatch(/\bfield-sizing-fixed\b/);
    expect(notes?.className).not.toMatch(/\bmax-h-28\b/);
    expect(notes?.className).toMatch(/\bflex-1\b/);
    expect(notes?.closest("label")?.className).toMatch(/\bflex-1\b/);
  });
});
