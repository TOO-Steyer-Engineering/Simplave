/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { DocumentsPlatformClient } from "../DocumentsPlatformClient";
import { ShellHeaderInsetProvider } from "@/components/shell/ShellHeaderInset";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => "/dashboard/documents",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("../actions", () => ({
  createPlatformDocumentWithUpload: vi.fn(),
}));

vi.mock("../DocumentsPlatformBrowseTable", () => ({
  DocumentsPlatformBrowseTable: () => null,
}));

vi.mock("@/components/ui/list-browse-page-header", () => ({
  ListBrowsePageHeader: () => null,
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe("DocumentsPlatformClient Upload-Button", () => {
  it("nutzt Outline statt Primary-Fill (kein schwarzer Speichern-Knopf)", () => {
    globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

    render(
      <ShellHeaderInsetProvider>
        <I18nProvider locale="de" messages={de}>
          <DocumentsPlatformClient
            rows={[]}
            canManage
            hubFilterDefaults={{ q: "", pet: "", date_from: "", date_to: "" }}
          />
        </I18nProvider>
      </ShellHeaderInsetProvider>,
    );

    const upload = screen.getByRole("button", { name: de.documentsPlatform.submitUpload });
    // Outline-Variante: transparente Fläche statt Primär-Füllung.
    expect(upload.className).toContain("bg-transparent");
    expect(upload.className).not.toContain("bg-primary");
    expect(upload.className).not.toContain("bg-[var(--theme-button-primary-bg)]");
  });
});
