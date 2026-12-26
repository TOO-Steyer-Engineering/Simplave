/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { BrandingHtmlImageToolbar } from "../BrandingHtmlImageToolbar";

vi.mock("@/app/(main)/company/branding/actions", () => ({
  uploadBrandingEmbed: vi.fn(),
}));

vi.mock("@/components/save-state", () => ({
  useSaveFeedback: () => ({
    showPersistSuccess: vi.fn(),
    showPersistError: vi.fn(),
    dismiss: vi.fn(),
  }),
}));

describe("BrandingHtmlImageToolbar", () => {
  it("fuegt ein Avatar-img mit Platzhalter ein", () => {
    const onInsert = vi.fn();
    render(
      <I18nProvider locale="de" messages={de}>
        <BrandingHtmlImageToolbar
          hasLogo
          logoPlaceholder="brand.logoUrl"
          showAvatar
          onInsert={onInsert}
        />
      </I18nProvider>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: de.company.branding.htmlImage.insertAvatar }),
    );

    expect(onInsert).toHaveBeenCalledTimes(1);
    expect(onInsert.mock.calls[0][0]).toContain('src="{{user.avatarUrl}}"');
    expect(onInsert.mock.calls[0][0]).toContain('width="72"');
  });

  it("zeigt den Avatar-Button nicht im Briefpapier-Editor", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <BrandingHtmlImageToolbar
          hasLogo
          logoPlaceholder="company.branding.logoUrl"
          onInsert={() => {}}
        />
      </I18nProvider>,
    );

    expect(
      screen.queryByRole("button", { name: de.company.branding.htmlImage.insertAvatar }),
    ).toBeNull();
  });
});
