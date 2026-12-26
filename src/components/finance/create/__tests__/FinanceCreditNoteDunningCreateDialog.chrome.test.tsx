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

import {
  FinanceCreditNoteCreateDialog,
  FinanceDunningCreateDialog,
} from "@/components/finance/create/FinanceVertriebCreateDialogs";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: () => null,
}));

function assertNumberAndFill(placeholder: string) {
  const numberInput = document.querySelector(`input[placeholder="${placeholder}"]`);
  expect(numberInput?.closest("label")?.className).toMatch(/\blg:col-span-2\b/);
  expect(numberInput?.className).toMatch(/\bmin-h-8\b/);
  expect(numberInput?.className).toContain("border-[color:var(--shell-border-strong)]");

  const notes = document.querySelector("textarea");
  expect(notes?.className).toMatch(/\bfield-sizing-fixed\b/);
  expect(notes?.className).not.toMatch(/\bmax-h-28\b/);
  expect(notes?.className).toMatch(/\bflex-1\b/);
}

describe("Gutschrift- und Mahnungs-Create-Chrome", () => {
  it("legt Gutschriftnr. und Betrag auf volle Breite und füllt den Grund", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <FinanceCreditNoteCreateDialog open onOpenChange={() => {}} options={{ customers: [] }} />
      </I18nProvider>,
    );

    assertNumberAndFill(de.financeCreditNotes.numberAutoHint);

    const amount = document.querySelector('input[type="number"]');
    expect(amount?.closest("label")?.className).toMatch(/\blg:col-span-2\b/);
  });

  it("legt Mahnungsnr. auf volle Breite und füllt Notizen", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <FinanceDunningCreateDialog open onOpenChange={() => {}} options={{ customers: [], invoices: [] }} />
      </I18nProvider>,
    );

    assertNumberAndFill(de.financeDunning.numberAutoHint);
  });
});
