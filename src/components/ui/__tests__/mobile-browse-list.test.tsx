/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  AppTable,
  AppTableBody,
  AppTableCell,
  AppTableEmptyRow,
  AppTableContextRow,
  AppTableHead,
  AppTableHeader,
} from "@/components/ui/app-table";
import { Badge } from "@/components/ui/badge";
import { BrowseDataTable } from "@/components/ui/browse-data-table";
import {
  extractBrowseNodeText,
  mapTanStackVisibleCellsToMobileRow,
  MobileBrowseList,
} from "@/components/ui/mobile-browse-list";
import { TableRow } from "@/components/ui/table";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

describe("MobileBrowseList", () => {
  it("rendert 2 Karten und ruft onOpen der ersten einmal auf", () => {
    const onOpenFirst = vi.fn();
    const onOpenSecond = vi.fn();

    render(
      <MobileBrowseList
        rows={[
          {
            id: "1",
            title: "Alpha GmbH",
            meta: [{ label: "Status", value: "Offen" }],
            onOpen: onOpenFirst,
          },
          {
            id: "2",
            title: "Beta AG",
            meta: [{ label: "Status", value: "Gewonnen" }],
            onOpen: onOpenSecond,
          },
        ]}
      />,
    );

    expect(screen.getByText("Alpha GmbH")).toBeTruthy();
    expect(screen.getByText("Beta AG")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Alpha GmbH/i }));

    expect(onOpenFirst).toHaveBeenCalledTimes(1);
    expect(onOpenSecond).not.toHaveBeenCalled();
  });

  it("rendert ohne onOpen keine klickbare Karte", () => {
    render(
      <MobileBrowseList
        rows={[
          {
            id: "1",
            title: "Nur Anzeige",
            meta: [{ label: "Status", value: "Offen" }],
          },
        ]}
      />,
    );

    expect(screen.getByText("Nur Anzeige")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("bricht Titel und Meta um statt sie abzuschneiden", () => {
    render(
      <MobileBrowseList
        rows={[
          {
            id: "1",
            title: "Sehr lange Firmenbezeichnung GmbH & Co. KG",
            meta: [{ label: "Status", value: "Offen mit Zusatzinfo" }],
          },
        ]}
      />,
    );

    const title = screen.getByText("Sehr lange Firmenbezeichnung GmbH & Co. KG");
    expect(title.className).toContain("break-words");
    expect(title.className).not.toContain("truncate");

    const value = screen.getByText("Offen mit Zusatzinfo");
    expect(value.className).toContain("break-words");
    expect(value.className).not.toContain("truncate");
  });

  it("zeigt Meta ohne wiederholte Spalten-Labels", () => {
    render(
      <MobileBrowseList
        rows={[
          {
            id: "1",
            title: "RE-1001",
            meta: [
              { label: "Subject", value: "Website Relaunch" },
              { label: "Customer", value: "Acme GmbH" },
            ],
          },
        ]}
      />,
    );

    expect(screen.getByText("RE-1001")).toBeTruthy();
    expect(screen.getByText("Website Relaunch")).toBeTruthy();
    expect(screen.getByText("Acme GmbH")).toBeTruthy();
    expect(screen.queryByText("Subject")).toBeNull();
    expect(screen.queryByText("Customer")).toBeNull();
  });

  it("hält Listen-Karten kompakt", () => {
    const { container } = render(
      <MobileBrowseList
        rows={[{ id: "1", title: "Alpha GmbH", meta: [{ label: "Status", value: "Offen" }] }]}
      />,
    );
    const card = container.querySelector("[data-simplave-list-card]");
    expect(card?.className).toContain("px-2.5");
    expect(card?.className).toContain("py-2");
    expect(card?.className).toContain("rounded-none");
    expect(card?.className).not.toMatch(/(?:^|\s)p-3(?:\s|$)/);
  });
});

describe("extractBrowseNodeText", () => {
  it("klebt Avatar-Initialen nicht an den Anzeigenamen", () => {
    const text = extractBrowseNodeText(
      <button type="button">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
          DM
        </span>
        <span className="truncate font-medium" title="Muench, Erika">
          Muench, Erika
        </span>
      </button>,
    );
    expect(text).toBe("Muench, Erika");
    expect(text).not.toContain("DMMuench");
  });

  it("übernimmt keine Icon-Button-aria-labels als Zelltext", () => {
    const text = extractBrowseNodeText(
      <button type="button" aria-label="Konto anlegen" title="Konto anlegen">
        <svg aria-hidden />
      </button>,
    );
    expect(text).toBe("");
  });

  it("liest den Namen aus entry-Props wenn die Zelle eine Dateizeilen-Komponente ist", () => {
    function FilesEntryName({ entry }: { entry: { name: string } }) {
      return <button type="button" />;
    }
    const text = extractBrowseNodeText(<FilesEntryName entry={{ name: "Mail" }} />);
    expect(text).toBe("Mail");
  });
});

describe("AppTable mobile empty state", () => {
  it("liest Kartentitel aus Zeilen-Komponenten, die Zellen intern rendern", () => {
    function TaskRow() {
      return (
        <AppTableContextRow>
          <AppTableCell>
            <button type="button" data-list-primary-link>
              Aufgabe Alpha
            </button>
          </AppTableCell>
          <AppTableCell>Hoch</AppTableCell>
        </AppTableContextRow>
      );
    }

    render(
      <AppTable>
        <AppTableHeader>
          <TableRow>
            <AppTableHead>Name</AppTableHead>
            <AppTableHead>Priorität</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <AppTableBody>
          <TaskRow />
        </AppTableBody>
      </AppTable>,
    );

    expect(screen.getByText("Aufgabe Alpha")).toBeTruthy();
    expect(screen.getByText("Hoch")).toBeTruthy();
    expect(screen.queryByText("—")).toBeNull();
  });

  it("zeigt Empty-Copy statt leerer Liste wenn nur AppTableEmptyRow vorhanden", () => {
    render(
      <AppTable>
        <AppTableHeader>
          <TableRow>
            <AppTableHead>Name</AppTableHead>
            <AppTableHead>Status</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <AppTableBody>
          <AppTableEmptyRow colSpan={2}>Keine Einträge</AppTableEmptyRow>
        </AppTableBody>
      </AppTable>,
    );

    expect(screen.getAllByText("Keine Einträge").length).toBeGreaterThan(0);
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("BrowseDataTable mobile cards", () => {
  it("mappt Status-Spalten als Badge neben dem Titel", () => {
    const row = mapTanStackVisibleCellsToMobileRow({
      id: "1",
      headers: ["Name", "Kunde", "Status"],
      cellTexts: ["LS-2026-0045", "Logistikzentrum Nord", "Finalisiert"],
    });

    expect(row.title).toBe("LS-2026-0045");
    expect(row.badge).toBe("Finalisiert");
    expect(row.meta.map((item) => item.value)).toEqual(["Logistikzentrum Nord"]);
  });

  it("rendert Karten ohne Button wenn kein Row-Open verdrahtet ist", () => {
    render(
      <BrowseDataTable
        columns={[
          { accessorKey: "name", header: "Name" },
          { accessorKey: "status", header: "Status" },
        ]}
        data={[
          { name: "Gamma KG", status: "Offen" },
          { name: "Delta OHG", status: "Geschlossen" },
        ]}
      />,
    );

    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("AppTable mobile name components", () => {
  it("öffnet die Karte wenn die Namenszelle onClick auf der Zeilen-Komponente trägt", () => {
    const onOpen = vi.fn();
    function FilesEntryName({
      entry,
      onClick,
    }: {
      entry: { name: string };
      onClick: () => void;
    }) {
      return <span>{entry.name}</span>;
    }

    render(
      <AppTable>
        <AppTableHeader>
          <TableRow>
            <AppTableHead>Name</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <AppTableBody>
          <TableRow>
            <AppTableCell>
              <FilesEntryName entry={{ name: "plan.pdf" }} onClick={onOpen} />
            </AppTableCell>
          </TableRow>
        </AppTableBody>
      </AppTable>,
    );

    fireEvent.click(screen.getByRole("button", { name: /plan\.pdf/i }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("öffnet Details aus dem Kontextmenü wenn die Zelle den Click intern hält", () => {
    const onOpenView = vi.fn();
    const onOpenPage = vi.fn();
    function DocumentNumber({ label }: { label: string }) {
      return <span>{label}</span>;
    }

    render(
      <AppTable>
        <AppTableHeader>
          <TableRow>
            <AppTableHead>ID</AppTableHead>
            <AppTableHead>Kunde</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <AppTableBody>
          <AppTableContextRow
            contextMenuActions={[
              { id: "open-page", label: "Öffnen", onSelect: onOpenPage },
              { id: "open-view", label: "Details", onSelect: onOpenView },
            ]}
          >
            <AppTableCell>
              <DocumentNumber label="GS-2026-006" />
            </AppTableCell>
            <AppTableCell>Logistikzentrum Nord GmbH & Co. KG</AppTableCell>
          </AppTableContextRow>
        </AppTableBody>
      </AppTable>,
    );

    fireEvent.click(screen.getByRole("button", { name: /GS-2026-006/i }));
    expect(onOpenView).toHaveBeenCalledTimes(1);
    expect(onOpenPage).not.toHaveBeenCalled();
  });

  it("öffnet das View-Modal statt der Detailseite wenn beides verdrahtet ist", () => {
    const onOpenView = vi.fn();

    render(
      <AppTable>
        <AppTableHeader>
          <TableRow>
            <AppTableHead>Name</AppTableHead>
            <AppTableHead>Aktionen</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <AppTableBody>
          <TableRow>
            <AppTableCell>
              <button type="button" data-list-primary-link onClick={onOpenView}>
                Stadtwerke Hamburg AG
              </button>
            </AppTableCell>
            <AppTableCell>
              <a href="/dashboard/finance/finance-core-delivery-notes/dn-1" aria-label="Öffnen">
                Öffnen
              </a>
            </AppTableCell>
          </TableRow>
        </AppTableBody>
      </AppTable>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Stadtwerke Hamburg AG/i }));
    expect(onOpenView).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("link", { name: /Stadtwerke Hamburg AG/i }),
    ).toBeNull();
  });

  it("zeigt Status-Badge aus der Status-Spalte neben dem Titel", () => {
    render(
      <AppTable>
        <AppTableHeader>
          <TableRow>
            <AppTableHead>Name</AppTableHead>
            <AppTableHead>Kunde</AppTableHead>
            <AppTableHead>Status</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <AppTableBody>
          <TableRow>
            <AppTableCell>
              <button type="button" data-list-primary-link>LS-2026-0045</button>
            </AppTableCell>
            <AppTableCell>Logistikzentrum Nord GmbH &amp; Co. KG</AppTableCell>
            <AppTableCell>
              <Badge variant="success">Finalisiert</Badge>
            </AppTableCell>
          </TableRow>
        </AppTableBody>
      </AppTable>,
    );

    expect(screen.getByText("LS-2026-0045")).toBeTruthy();
    expect(screen.getByText("Finalisiert")).toBeTruthy();
    expect(screen.getByText("Logistikzentrum Nord GmbH & Co. KG")).toBeTruthy();
  });

  it("nutzt data-mobile-browse-value statt des Desktop-Zelltexts", () => {
    render(
      <AppTable>
        <AppTableHeader>
          <TableRow>
            <AppTableHead>Artikelnr.</AppTableHead>
            <AppTableHead>Bezeichnung</AppTableHead>
            <AppTableHead>Lager</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <AppTableBody>
          <TableRow>
            <AppTableCell>ART-EN-001</AppTableCell>
            <AppTableCell>BigBag für Bauschutt 1 m³</AppTableCell>
            <AppTableCell data-mobile-browse-value="50 Stk · Baustellenlager Klinikum Eppendorf">
              Baustellenlager Klinikum Eppendorf
            </AppTableCell>
          </TableRow>
        </AppTableBody>
      </AppTable>,
    );

    expect(screen.getByText("50 Stk · Baustellenlager Klinikum Eppendorf")).toBeTruthy();
    expect(screen.queryByText("Baustellenlager Klinikum Eppendorf")).toBeNull();
  });

  it("zeigt data-mobile-browse-badge neben dem Titel", () => {
    render(
      <AppTable>
        <AppTableHeader>
          <TableRow>
            <AppTableHead>Name</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <AppTableBody>
          <TableRow>
            <AppTableCell>
              <button type="button" data-mobile-browse-badge="Geteilt">
                plan.pdf
              </button>
            </AppTableCell>
          </TableRow>
        </AppTableBody>
      </AppTable>,
    );

    expect(screen.getByText("plan.pdf")).toBeTruthy();
    expect(screen.getByText("Geteilt")).toBeTruthy();
  });
});

describe("AppTable mobile row actions", () => {
  it("löscht nicht beim Antippen, wenn nur ein Icon-Papierkorb onClick hat", () => {
    const onRemove = vi.fn();
    render(
      <AppTable>
        <AppTableHeader>
          <TableRow>
            <AppTableHead>Name</AppTableHead>
            <AppTableHead>Aktionen</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <AppTableBody>
          <TableRow>
            <AppTableCell>
              <span>Becker, Stefan</span>
            </AppTableCell>
            <AppTableCell>
              <button type="button" aria-label="Entfernen" onClick={onRemove}>
                <svg className="size-4 text-destructive" />
              </button>
            </AppTableCell>
          </TableRow>
        </AppTableBody>
      </AppTable>,
    );

    fireEvent.click(screen.getByText("Becker, Stefan"));
    expect(onRemove).not.toHaveBeenCalled();
  });

  it("öffnet über den Namens-Link und hält Löschen als Icon-Aktion rechts getrennt", () => {
    const onOpen = vi.fn();
    const onRemove = vi.fn();
    render(
      <AppTable>
        <AppTableHeader>
          <TableRow>
            <AppTableHead>Name</AppTableHead>
            <AppTableHead>Rolle</AppTableHead>
            <AppTableHead>Aktionen</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <AppTableBody>
          <TableRow>
            <AppTableCell>
              <button type="button" data-list-primary-link onClick={onOpen}>
                Becker, Stefan
              </button>
            </AppTableCell>
            <AppTableCell>Site Manager</AppTableCell>
            <AppTableCell data-mobile-browse-actions="">
              <button type="button" aria-label="Entfernen" onClick={onRemove}>
                <svg className="size-4 text-destructive" />
              </button>
            </AppTableCell>
          </TableRow>
        </AppTableBody>
      </AppTable>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Becker, Stefan/i }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onRemove).not.toHaveBeenCalled();
    expect(document.querySelector("[data-mobile-browse-action-row]")).toBeNull();
    expect(document.querySelector("[data-mobile-browse-icon-actions]")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Entfernen" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("zeigt Aktionen als einzelne Knöpfe statt als Fließtext", () => {
    const onRename = vi.fn();
    render(
      <AppTable>
        <AppTableHeader>
          <TableRow>
            <AppTableHead>Name</AppTableHead>
            <AppTableHead>Aktionen</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <AppTableBody>
          <TableRow>
            <AppTableCell>
              <button type="button">Protokoll.pdf</button>
            </AppTableCell>
            <AppTableCell data-mobile-browse-actions="">
              <button type="button" onClick={onRename}>
                Umbenennen
              </button>
              <button type="button">Teilen</button>
              <button type="button" className="text-destructive">
                Löschen
              </button>
            </AppTableCell>
          </TableRow>
        </AppTableBody>
      </AppTable>,
    );

    expect(screen.getByRole("button", { name: "Umbenennen" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Teilen" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Löschen" })).toBeTruthy();
    expect(screen.queryByText("Umbenennen Teilen Löschen")).toBeNull();
    expect(document.querySelector("[data-mobile-browse-action-row]")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Umbenennen" }));
    expect(onRename).toHaveBeenCalledTimes(1);
  });

  it("macht die Karte zum Ziel-Link wenn die Zeile einen href trägt", () => {
    render(
      <AppTable>
        <AppTableHeader>
          <TableRow>
            <AppTableHead>Name</AppTableHead>
            <AppTableHead>Status</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <AppTableBody>
          <TableRow>
            <AppTableCell>
              <a href="/dashboard/hr/hr-core-employees?employee=abc" className="ui-link">
                Jonas Weber
              </a>
            </AppTableCell>
            <AppTableCell>Aktiv</AppTableCell>
          </TableRow>
        </AppTableBody>
      </AppTable>,
    );

    const link = screen.getByRole("link", { name: /Jonas Weber/i });
    expect(link.getAttribute("href")).toBe("/dashboard/hr/hr-core-employees?employee=abc");
  });
});
