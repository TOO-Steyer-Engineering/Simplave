/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

import { FilesTable } from "../FilesTable";
import type { FilesEntry } from "@/lib/files/ocis-webdav";

let isMobile = false;

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => isMobile,
}));

const FILE: FilesEntry = {
  name: "plan.pdf",
  path: "plan.pdf",
  isFolder: false,
  sizeBytes: 1,
  modifiedAt: "2026-09-15T00:00:00.000Z",
  itemId: "i1",
  shared: false,
};

const SHARED_FILE: FilesEntry = {
  name: "ERP-Test_v2.pptx",
  path: "ERP-Test_v2.pptx",
  isFolder: false,
  sizeBytes: 4_300_000,
  modifiedAt: "2026-09-05T15:29:00.000Z",
  itemId: "i3",
  shared: true,
};

const FOLDER: FilesEntry = {
  name: "Mail",
  path: "Mail",
  isFolder: true,
  sizeBytes: 0,
  modifiedAt: "2026-09-15T00:00:00.000Z",
  itemId: "i2",
  shared: false,
  childCount: 3,
};

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

function renderTable(
  onMove = vi.fn(),
  onDropOsFiles = vi.fn(),
  options: {
    entries?: FilesEntry[];
    onOpenFile?: ReturnType<typeof vi.fn>;
    onOpenFolder?: ReturnType<typeof vi.fn>;
    loadShareHint?: (entry: FilesEntry) => Promise<string>;
  } = {},
) {
  const onOpenFile = options.onOpenFile ?? vi.fn();
  const onOpenFolder = options.onOpenFolder ?? vi.fn();
  const view = render(
    <I18nProvider locale="de" messages={de}>
      <FilesTable
        entries={options.entries ?? [FOLDER, FILE]}
        canWrite
        canShare
        emptyMessage="leer"
        downloadHref={() => "/dl"}
        loadShareHint={options.loadShareHint}
        onOpenFolder={onOpenFolder}
        onOpenFile={onOpenFile}
        onRename={vi.fn()}
        onDelete={vi.fn()}
        onShare={vi.fn()}
        onMove={onMove}
        onDropOsFiles={onDropOsFiles}
      />
    </I18nProvider>,
  );
  return { ...view, onOpenFile, onOpenFolder };
}

beforeEach(() => {
  isMobile = false;
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("FilesTable mobile cards", () => {
  it("zeigt Ordner- und Dateinamen statt nur Gedankenstrich", () => {
    isMobile = true;
    renderTable();
    expect(screen.getByText("Mail")).toBeTruthy();
    expect(screen.getByText("plan.pdf")).toBeTruthy();
    expect(screen.queryByText("—")).toBeNull();
  });

  it("zeigt die Dateizahl im Ordner auf der Karte", () => {
    isMobile = true;
    renderTable();
    expect(screen.getByText("3 Dateien")).toBeTruthy();
  });

  it("öffnet Datei und Ordner per Kartenklick", () => {
    isMobile = true;
    const { onOpenFile, onOpenFolder } = renderTable();
    fireEvent.click(screen.getByRole("button", { name: /plan\.pdf/i }));
    fireEvent.click(screen.getByRole("button", { name: /Mail/i }));
    expect(onOpenFile).toHaveBeenCalledTimes(1);
    expect(onOpenFile.mock.calls[0][0]).toMatchObject({ name: "plan.pdf" });
    expect(onOpenFolder).toHaveBeenCalledTimes(1);
    expect(onOpenFolder.mock.calls[0][0]).toMatchObject({ name: "Mail" });
  });

  it("öffnet geteilte Dateien und zeigt den Geteilt-Hinweis", () => {
    isMobile = true;
    const { onOpenFile } = renderTable(vi.fn(), vi.fn(), {
      entries: [SHARED_FILE],
      loadShareHint: async () => "Geteilt mit Max",
    });
    expect(screen.getByText("ERP-Test_v2.pptx")).toBeTruthy();
    expect(screen.getByText("Geteilt")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /ERP-Test_v2/i }));
    expect(onOpenFile).toHaveBeenCalledTimes(1);
    expect(onOpenFile.mock.calls[0][0]).toMatchObject({ name: "ERP-Test_v2.pptx" });
  });
});

describe("FilesTable desktop size", () => {
  it("zeigt die Dateizahl statt Gedankenstrich in der Groessenspalte", () => {
    renderTable();
    expect(screen.getByText("3 Dateien")).toBeTruthy();
  });
});

describe("FilesTable actions and drop", () => {
  it("zeigt keine Text-Links Umbenennen Teilen Löschen Herunterladen", () => {
    renderTable();
    expect(screen.queryByRole("button", { name: de.files.actions.rename })).toBeNull();
    expect(screen.queryByRole("link", { name: de.files.actions.download })).toBeNull();
    expect(screen.getAllByRole("button", { name: de.files.actions.more }).length).toBeGreaterThan(0);
  });

  it("nimmt OS-Drop auf einer Ordnerzeile entgegen", () => {
    const onDropOsFiles = vi.fn();
    renderTable(vi.fn(), onDropOsFiles);
    const file = new File([new Uint8Array([1])], "x.txt");
    const row = screen.getByRole("button", { name: FOLDER.name }).closest("tr")!;
    fireEvent.drop(row, {
      dataTransfer: {
        files: [file],
        types: ["Files"],
        items: [{ kind: "file", type: "", getAsFile: () => file }],
      },
    });
    expect(onDropOsFiles).toHaveBeenCalled();
    expect(onDropOsFiles.mock.calls[0][1]).toBe("Mail");
  });
});
