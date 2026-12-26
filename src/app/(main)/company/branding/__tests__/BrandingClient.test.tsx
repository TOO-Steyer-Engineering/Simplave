/** @vitest-environment jsdom */

import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { ShellHeaderInsetProvider } from "@/components/shell/ShellHeaderInset";
import { BrandingClient } from "../BrandingClient";
import { uploadBrandingAsset } from "../actions";

vi.mock("../actions", () => ({
  loadBranding: vi.fn(async () => ({ branding: null })),
  saveBrandingLetterhead: vi.fn(async () => ({ ok: true })),
  uploadBrandingAsset: vi.fn(async () => ({ ok: true })),
  uploadBrandingEmbed: vi.fn(async () => ({ ok: true, url: "/api/branding/media/x" })),
  getBrandingAssetUrl: vi.fn(async () => null),
}));

vi.mock("@/components/company/CompanyBankSelector", () => ({
  CompanyBankSelector: () => <div data-testid="bank-selector" />,
}));

vi.mock("@/components/company/LetterheadEditorSection", () => ({
  LetterheadEditorSection: () => <div data-testid="letterhead-section" />,
}));

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/components/save-state", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/save-state")>();
  return {
    ...actual,
    useSaveFeedback: () => ({
      showPersistSuccess: vi.fn(),
      showPersistError: vi.fn(),
      dismiss: vi.fn(),
    }),
  };
});

function renderBranding() {
  return render(
    <I18nProvider locale="de" messages={de}>
      <ShellHeaderInsetProvider>
        <BrandingClient
          initialBranding={null}
          companyBankAccounts={[]}
          initialDocumentTypes={[]}
          initialLetterheadProfiles={[]}
          initialMailSignature={{
            templateHtml: "",
            enabled: true,
            previewHtml: "",
            hasLogo: false,
            placeholders: {},
            personalBlockHtml: "",
          }}
          tenantId={null}
        />
      </ShellHeaderInsetProvider>
    </I18nProvider>,
  );
}

describe("BrandingClient upload buttons", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("öffnet den Dateidialog für Favicon und Logo per Upload-Button", () => {
    const clickSpy = vi.spyOn(HTMLInputElement.prototype, "click");

    renderBranding();

    const faviconSection = screen.getByRole("heading", {
      name: de.company.branding.favicon.title,
    }).closest("section");
    const logoSection = screen.getByRole("heading", {
      name: de.company.branding.logo.title,
    }).closest("section");

    expect(faviconSection).toBeTruthy();
    expect(logoSection).toBeTruthy();

    fireEvent.click(
      within(faviconSection as HTMLElement).getByRole("button", {
        name: de.common.upload,
      }),
    );
    fireEvent.click(
      within(logoSection as HTMLElement).getByRole("button", {
        name: de.common.upload,
      }),
    );

    expect(clickSpy).toHaveBeenCalledTimes(2);
    clickSpy.mockRestore();
  });

  it("lädt Favicon und Logo über uploadBrandingAsset hoch", async () => {
    renderBranding();

    const fileInputs = document.querySelectorAll<HTMLInputElement>("input[type='file']");
    const faviconInput = fileInputs[0];
    const logoInput = fileInputs[1];
    const faviconFile = new File(["favicon"], "favicon.png", { type: "image/png" });
    const logoFile = new File(["logo"], "logo.png", { type: "image/png" });

    fireEvent.change(faviconInput, { target: { files: [faviconFile] } });
    fireEvent.change(logoInput, { target: { files: [logoFile] } });

    await vi.waitFor(() => {
      expect(uploadBrandingAsset).toHaveBeenCalledTimes(2);
    });

    expect(uploadBrandingAsset).toHaveBeenNthCalledWith(
      1,
      "favicon",
      expect.any(FormData),
    );
    expect(uploadBrandingAsset).toHaveBeenNthCalledWith(2, "logo", expect.any(FormData));
  });
});
