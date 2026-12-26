/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FilesSharesTable } from "@/components/files/FilesSharesTable";
import type { FilesOutgoingShare } from "@/lib/files/outgoing-space";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({
    t: (key: string) => {
      const map: Record<string, string> = {
        "common.name": "Name",
        "common.actions": "Aktionen",
        "files.sharesList.space": "Bereich",
        "files.sharesList.with": "Geteilt mit",
        "files.sharesList.open": "Öffnen",
        "files.actions.share": "Teilen",
        "files.spaces.personal": "Persönlich",
        "files.share.roleViewer": "Ansehen",
        "files.share.roleEditor": "Bearbeiten",
        "files.share.unknownPerson": "Unbekannt",
      };
      return map[key] ?? key;
    },
  }),
}));

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

vi.stubGlobal("ResizeObserver", ResizeObserverStub);

const share: FilesOutgoingShare = {
  driveId: "personal$1",
  path: "SharePoint_Banner.png",
  name: "SharePoint_Banner.png",
  isFolder: false,
  spaceKind: "personal",
  recipients: [
    { permissionId: "p1", displayName: "Max Mustermann", role: "editor" },
    { permissionId: "p2", displayName: "Erika Musterfrau", role: "viewer" },
  ],
};

describe("FilesSharesTable", () => {
  it("öffnet und teilt per Rechtsklick auf der Zeile", () => {
    const onOpen = vi.fn();
    const onShare = vi.fn();

    render(
      <FilesSharesTable
        shares={[share]}
        canShare
        emptyMessage="leer"
        onOpen={onOpen}
        onShare={onShare}
      />,
    );

    fireEvent.contextMenu(screen.getByText("SharePoint_Banner.png"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Öffnen" }));
    expect(onOpen).toHaveBeenCalledWith(share);

    fireEvent.contextMenu(screen.getByText("SharePoint_Banner.png"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Teilen" }));
    expect(onShare).toHaveBeenCalledWith(share);
  });
});
