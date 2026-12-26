/** @vitest-environment jsdom */

import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { PlatformCurrentFileAttachmentSurface } from "../PlatformCurrentFileAttachmentSurface";
import type { AttachmentViewModel } from "@/lib/documents/attachment-types";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

const viewerLabels = {
  panelTitle: "Vorschau",
  embedTitle: "embed",
  unavailableInline: "Nicht verfügbar",
  noEmbedInline: "Kein Embed",
};

function baseVm(overrides: Partial<AttachmentViewModel>): AttachmentViewModel {
  return {
    id: "f1",
    documentType: "platform_document",
    documentId: "d1",
    label: null,
    fileName: "x.pdf",
    mimeType: "application/pdf",
    sizeBytes: 1,
    bucketName: "b",
    objectPath: "p",
    storageProvider: "supabase-storage",
    availabilityStatus: "available",
    previewUrl: null,
    downloadUrl: null,
    uploadedAt: null,
    uploadedBy: null,
    sourceKind: "document_attachment",
    category: null,
    categoryLabelKey: null,
    requirementCodes: [],
    isRequiredCandidate: false,
    requirementStatusSummary: null,
    ...overrides,
  };
}

function renderSurface(props: React.ComponentProps<typeof PlatformCurrentFileAttachmentSurface>) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <PlatformCurrentFileAttachmentSurface {...props} />
    </I18nProvider>,
  );
}

describe("PlatformCurrentFileAttachmentSurface", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders nothing for absent", () => {
    const { container } = render(
      <PlatformCurrentFileAttachmentSurface
        state={{ kind: "absent" }}
        sectionTitle="Datei"
        unresolvedLabel="U"
        downloadLabel="D"
        previewLabel="P"
        translateAvailability={() => "OK"}
        viewerLabels={viewerLabels}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("shows unresolved notice", () => {
    render(
      <PlatformCurrentFileAttachmentSurface
        state={{ kind: "unresolved_reference" }}
        sectionTitle="Datei"
        unresolvedLabel="Nicht geladen"
        downloadLabel="D"
        previewLabel="P"
        translateAvailability={() => "OK"}
        viewerLabels={viewerLabels}
      />
    );
    expect(screen.getByText("Nicht geladen")).toBeTruthy();
  });

  it("shows resolved file name and availability (Documents Detail smoke)", () => {
    const vm = baseVm({ availabilityStatus: "available" });
    renderSurface({
      state: { kind: "resolved", attachment: vm },
      sectionTitle: "Aktuelle Datei",
      unresolvedLabel: "U",
      downloadLabel: "DL",
      previewLabel: "PV",
      translateAvailability: () => "Verfügbar",
      viewerLabels,
    });
    expect(screen.getByText("x.pdf")).toBeTruthy();
    expect(screen.getByText("Verfügbar")).toBeTruthy();
  });

  it("nutzt Same-Origin-API fuer Vorschau trotz previewUrl", async () => {
    const vm = baseVm({
      id: "f-preview",
      fileName: "Angebot.pdf",
      previewUrl: "https://example.com/signed-preview",
      downloadUrl: "https://example.com/signed-download",
    });
    renderSurface({
      state: { kind: "resolved", attachment: vm },
      sectionTitle: "Aktuelle Datei",
      unresolvedLabel: "U",
      downloadLabel: "DL",
      previewLabel: "PV",
      translateAvailability: () => "Verfügbar",
      viewerLabels,
    });

    fireEvent.click(screen.getByRole("button", { name: "PV" }));
    const dialog = await screen.findByRole("dialog");
    const frame = dialog.querySelector("iframe");
    expect(frame?.getAttribute("src")).toContain("/api/documents/attachments/f-preview/file");
    expect(frame?.getAttribute("src")).not.toContain("example.com");
  });
});
