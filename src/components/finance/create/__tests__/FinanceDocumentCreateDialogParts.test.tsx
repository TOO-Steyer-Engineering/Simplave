/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import {
  FinanceCreateFillTextareaField,
  FinanceCreateNumberField,
  FinanceDocumentCreateDialogFrame,
} from "@/components/finance/create/FinanceDocumentCreateDialogParts";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
});

describe("FinanceDocumentCreateDialogFrame footer bleed", () => {
  it("hält Header außerhalb der Form und clippt den Footer-Bleed nicht mit overflow-hidden", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <FinanceDocumentCreateDialogFrame
          open
          onOpenChange={() => {}}
          title="Neues Angebot"
          error={null}
          errorPrefix="financeOffers"
          isPending={false}
          onCancel={() => {}}
          submitLabel={de.common.create}
          onSubmit={(e) => e.preventDefault()}
        >
          <p>Felder</p>
        </FinanceDocumentCreateDialogFrame>
      </I18nProvider>,
    );

    const footer = document.querySelector("[data-slot='dialog-footer']");
    expect(footer).toBeTruthy();
    const form = footer?.closest("form");
    expect(form).toBeTruthy();
    expect(form?.className).not.toMatch(/\boverflow-hidden\b/);

    const header = document.querySelector("[data-slot='dialog-header']");
    expect(header).toBeTruthy();
    expect(form?.contains(header)).toBe(false);

    expect(screen.getByRole("button", { name: de.common.cancel })).toBeTruthy();
    expect(screen.getByRole("button", { name: de.common.create })).toBeTruthy();
  });

  it("lässt das Feld-Raster inhaltsgroß und die Notizen die Restfläche füllen", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <FinanceDocumentCreateDialogFrame
          open
          onOpenChange={() => {}}
          title="Neue Bestellung"
          error={null}
          errorPrefix="financeOrders"
          isPending={false}
          onCancel={() => {}}
          submitLabel={de.common.create}
          onSubmit={(e) => e.preventDefault()}
          fillAfter={<textarea data-testid="fill-notes" />}
        >
          <p>Felder</p>
        </FinanceDocumentCreateDialogFrame>
      </I18nProvider>,
    );

    const notes = screen.getByTestId("fill-notes");
    const region = notes.parentElement;
    expect(region?.className).toMatch(/\bflex-1\b/);
    expect(region?.className).not.toMatch(/\bshrink-0\b/);

    const body = region?.parentElement;
    expect(body?.className).toMatch(/\bflex-1\b/);
    expect(body?.className).toMatch(/\boverflow-y-auto\b/);
    expect(body?.className).toMatch(/\boverflow-x-hidden\b/);

    const gridScroll = body?.firstElementChild;
    expect(gridScroll?.className).toMatch(/\bshrink-0\b/);
    expect(gridScroll?.className).not.toMatch(/\bflex-1\b/);
  });

  it("lässt die Notiz-Textarea die Restfläche unter dem Raster füllen", () => {
    const { container } = render(
      <FinanceCreateFillTextareaField label="Interne Notizen" value="" onChange={() => {}} />,
    );
    const textarea = container.querySelector("textarea");

    expect(textarea?.className).toMatch(/\bfield-sizing-fixed\b/);
    expect(textarea?.className).not.toMatch(/\bfield-sizing-content\b/);
    expect(textarea?.className).not.toMatch(/\bmax-h-28\b/);
    expect(textarea?.className).toMatch(/\bflex-1\b/);
    expect(textarea?.className).toMatch(/\bresize-none\b/);
    expect(textarea?.closest("label")?.className).toMatch(/\bflex-1\b/);
  });

  it("legt Belegnummern auf volle Rasterbreite mit 32px-Input-Chrome", () => {
    const { container } = render(
      <FinanceCreateNumberField
        label="Bestellungsnr. (Optional)"
        value=""
        onChange={() => {}}
        placeholder="Leer = Nummer aus Finanz-Nummernkreis oder Fallback"
      />,
    );
    const field = container.querySelector("label");
    const input = container.querySelector("input");

    expect(field?.className).toMatch(/\blg:col-span-2\b/);
    expect(input?.className).toMatch(/\bh-8\b/);
    expect(input?.className).toMatch(/\bmin-h-8\b/);
    expect(input?.className).toMatch(/\bappearance-none\b/);
    expect(input?.className).toContain("border-[color:var(--shell-border-strong)]");
  });
});
