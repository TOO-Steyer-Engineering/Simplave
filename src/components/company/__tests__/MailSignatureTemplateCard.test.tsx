/** @vitest-environment jsdom */

import type { ComponentProps } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { MailSignatureTemplateCard } from "../MailSignatureTemplateCard";
import type { MailSignatureTemplate } from "@/app/(main)/company/branding/signature-actions";

vi.mock("@/components/company/BrandingHtmlImageToolbar", () => ({
  BrandingHtmlImageToolbar: () => <div data-testid="image-toolbar" />,
}));

vi.mock("@/app/(main)/company/branding/signature-actions", () => ({
  saveMailSignatureTemplate: vi.fn(),
}));

const initial: MailSignatureTemplate = {
  templateHtml: "<p>{{user.name}}</p>",
  enabled: true,
  previewHtml: "<div data-erp-signature=\"1\"><p>Max Mustermann</p></div>",
  hasLogo: false,
  placeholders: {
    "user.name": "Max Mustermann",
    "user.email": "max@example.com",
  },
  personalBlockHtml: "",
};

function renderCard(props?: Partial<ComponentProps<typeof MailSignatureTemplateCard>>) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <MailSignatureTemplateCard initial={initial} {...props} />
    </I18nProvider>,
  );
}

describe("MailSignatureTemplateCard", () => {
  it("blendet per Toggle die aufgeloesten Platzhalter-Werte ein", () => {
    renderCard();

    expect(screen.getByRole("button", { name: "{{user.name}}" })).toBeTruthy();

    fireEvent.click(screen.getByRole("switch", { name: de.company.branding.mailSignature.showValues }));

    expect(screen.getByRole("button", { name: "Max Mustermann" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "{{user.name}}" })).toBeNull();
  });

  it("aktualisiert die Vorschau beim Tippen, ohne zu speichern", () => {
    renderCard();

    const preview = screen.getByTestId("mail-signature-live-preview");
    expect(preview.innerHTML).toContain("Max Mustermann");
    expect(preview.innerHTML).not.toContain("Hallo");

    fireEvent.change(screen.getByLabelText(de.company.branding.mailSignature.templateLabel), {
      target: { value: "<p>Hallo {{user.name}}</p>" },
    });

    expect(preview.innerHTML).toContain("Hallo");
    expect(preview.innerHTML).toContain("Max Mustermann");
  });
});
