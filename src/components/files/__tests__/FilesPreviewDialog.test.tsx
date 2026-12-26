/** @vitest-environment jsdom */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FilesPreviewDialog } from "../FilesPreviewDialog";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import type { FilesEntry } from "@/lib/files/ocis-webdav";

const useIsMobileMock = vi.hoisted(() => vi.fn(() => false));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => useIsMobileMock(),
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/components/office/OfficeDocumentSurface", () => ({
  OfficeDocumentSurface: ({ fileName }: { fileName: string }) => (
    <div>office-surface:{fileName}</div>
  ),
}));

function entry(name: string, sizeBytes = 1200): FilesEntry {
  return {
    name,
    path: name,
    isFolder: false,
    sizeBytes,
    modifiedAt: "2026-08-31T00:00:00.000Z",
    itemId: "personal$1!a",
    shared: false,
  };
}

function renderPreview(file: FilesEntry, onClose: () => void = () => {}) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <FilesPreviewDialog
        fileName={file.name}
        sizeBytes={file.sizeBytes}
        downloadHref={`/api/files/download?driveId=personal%241&path=${encodeURIComponent(file.path)}`}
        previewHref={`/api/files/download?driveId=personal%241&path=${encodeURIComponent(file.path)}&inline=1`}
        onClose={onClose}
      />
    </I18nProvider>,
  );
}

describe("FilesPreviewDialog", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    useIsMobileMock.mockReturnValue(false);
  });

  it("zeigt fuer Archive nur den Hinweis, nicht die Office-Flaeche", () => {
    renderPreview(entry("archiv.zip"));
    expect(screen.getByText(de.files.preview.unavailable)).toBeTruthy();
    expect(screen.queryByText("office-surface:archiv.zip")).toBeNull();
  });

  it("laedt eine Office-Datei bis 25 MB und zeigt sie ohne Workspace-Link", async () => {
    const bytes = new Uint8Array([0x50, 0x4b]).buffer;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(bytes, {
          status: 200,
          headers: {
            "content-length": String(20 * 1024 * 1024),
            "content-type":
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          },
        }),
      ),
    );

    renderPreview(entry("Brief.docx", 20 * 1024 * 1024));

    expect(await screen.findByText("office-surface:Brief.docx")).toBeTruthy();
    expect(screen.queryByRole("link", { name: de.files.preview.openInOffice })).toBeNull();
    expect(screen.getByRole("button", { name: de.files.preview.openDownload })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: de.common.close }).length).toBeGreaterThan(0);
  });

  it("zeigt Markdown als Text, nicht den Office-Ladehinweis", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("# Titel\n\nAbsatz", { status: 200 })));
    renderPreview(entry("Protokoll.md"));
    expect(await screen.findByText(/# Titel/)).toBeTruthy();
    expect(screen.queryByText(de.office.loading)).toBeNull();
  });

  it("zeigt bei fehlgeschlagenem Text-Fetch den Hinweis, Dialog bleibt", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 404 })));
    renderPreview(entry("Notiz.txt"));
    expect(await screen.findByText(de.files.preview.loadFailed)).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("feuert onClose beim Klick auf Herunterladen nicht", () => {
    const onClose = vi.fn();
    renderPreview(entry("Angebot.pdf"), onClose);
    fireEvent.click(screen.getByRole("button", { name: de.files.preview.openDownload }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("zeigt den Ablage-Link nur wenn openPageHref gesetzt ist", () => {
    renderPreview(entry("SharePoint_Banner.png"));
    expect(screen.queryByRole("link", { name: de.files.openInFiles })).toBeNull();

    render(
      <I18nProvider locale="de" messages={de}>
        <FilesPreviewDialog
          fileName="SharePoint_Banner.png"
          downloadHref="/api/files/download?driveId=personal%241&path=x.png"
          previewHref="/api/files/download?driveId=personal%241&path=x.png&inline=1"
          openPageHref="/dashboard/files?driveId=personal%241&path=x.png"
          onClose={() => {}}
        />
      </I18nProvider>,
    );

    const link = screen.getByRole("button", { name: de.files.openInFiles });
    expect(link.getAttribute("href")).toBe("/dashboard/files?driveId=personal%241&path=x.png");
  });

  it("lehnt Dateien ueber 25 MB mit der Groessenmeldung ab", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(null, {
          status: 200,
          headers: { "content-length": String(26 * 1024 * 1024) },
        }),
      ),
    );

    renderPreview(entry("gross.docx", 26 * 1024 * 1024));

    await waitFor(() => {
      expect(screen.getByText(de.office.fileTooLarge)).toBeTruthy();
    });
    expect(screen.queryByText("office-surface:gross.docx")).toBeNull();
  });

  it("laesst das Vorschaubild am Desktop ohne Vollbild-Tipp", () => {
    renderPreview(entry("foto.JPG"));
    const img = screen.getByRole("img", { name: "foto.JPG" });
    expect(img.closest("button")).toBeNull();
    expect(document.querySelector("[data-files-image-fullscreen]")).toBeNull();
  });

  it("oeffnet Bilder am Handy per Tipp im Vollbild und schliesst ohne onClose", () => {
    const onClose = vi.fn();
    useIsMobileMock.mockReturnValue(true);
    renderPreview(entry("foto.JPG"), onClose);

    const img = screen.getByRole("img", { name: "foto.JPG" });
    const expand = img.closest("button");
    expect(expand).toBeTruthy();
    fireEvent.click(expand!);

    const overlay = document.querySelector("[data-files-image-fullscreen]");
    expect(overlay).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: de.common.dialogExitFullscreen }));
    expect(document.querySelector("[data-files-image-fullscreen]")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });
});
