/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

import { DocumentsModuleSettingsClient } from "../DocumentsModuleSettingsClient";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("../actions", () => ({
  saveDocumentsModuleSettings: vi.fn(),
}));

const initial = {
  documents_module_enabled: true,
  documents_ingress_manual_upload_enabled: true,
  documents_hub_sidebar_enabled: false,
};

describe("DocumentsModuleSettingsClient", () => {
  it("zeigt Modul- und Upload-Schalter, keinen Sidebar-Hub-Schalter und keine Platzhalter", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <DocumentsModuleSettingsClient initial={initial} />
      </I18nProvider>,
    );

    expect(screen.getByText(de.settings.documentsModule.fieldModuleEnabled)).toBeTruthy();
    expect(screen.getByText(de.settings.documentsModule.fieldManualUpload)).toBeTruthy();
    expect(screen.queryByText(de.settings.documentsModule.fieldHubSidebar)).toBeNull();

    expect(screen.queryByText(de.settings.documentsModule.fieldMode)).toBeNull();
    expect(screen.queryByText(de.settings.documentsModule.fieldKiFallback)).toBeNull();
    expect(screen.queryByText(de.settings.documentsModule.fieldCountry)).toBeNull();
    expect(screen.queryByText(de.settings.documentsModule.fieldStorage)).toBeNull();
    expect(screen.queryByText(de.settings.documentsModule.storageInternal)).toBeNull();
    expect(screen.queryByText(de.settings.documentsModule.fieldOcrFlag)).toBeNull();
    expect(screen.queryByText(de.settings.documentsModule.fieldConfidentiality)).toBeNull();
    expect(screen.queryByText(de.settings.documentsModule.fieldRetention)).toBeNull();
    expect(screen.queryByText(de.settings.documentsModule.linkToAblage)).toBeNull();
    expect(screen.queryByRole("link", { name: de.settings.documentsModule.linkToAblage })).toBeNull();
  });
});
