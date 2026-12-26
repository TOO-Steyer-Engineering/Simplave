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

import { FinanceOfferCreateDialog } from "@/components/finance/create/FinanceVertriebCreateDialogs";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: () => <button type="button">Datum</button>,
}));

describe("FinanceOfferCreateDialog chrome", () => {
  it("hält Währung und Gültig-bis als Paar und Notizen in der Restfläche", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <FinanceOfferCreateDialog open onOpenChange={() => {}} options={{ customers: [] }} />
      </I18nProvider>,
    );

    const currency = document.querySelector('[aria-label="Währung"]');
    const pair = currency?.closest("div.grid");
    expect(pair?.className).toMatch(/\bsm:grid-cols-2\b/);
    expect(pair?.className).toMatch(/\bcol-span-full\b/);

    const notes = document.querySelector("textarea");
    expect(notes?.className).not.toMatch(/\bmax-h-28\b/);
    expect(notes?.className).toMatch(/\bflex-1\b/);
  });
});
