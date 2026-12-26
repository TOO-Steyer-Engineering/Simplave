/** @vitest-environment jsdom */

/**
 * Der Explorer gegen die Zusagen der Server-Schicht.
 *
 * Sechs davon sind Grenzen und nicht Feinschliff, und fuer jede wird hier der
 * **verbotene** Fall geprueft, nicht nur der erlaubte:
 *
 * 1. Ohne `files.write` gibt es keinen Knopf, der schreibt.
 * 2. Ohne `files.share` gibt es keinen Weg zum Teilen -- und `files.write`
 *    ersetzt dieses Recht nicht, in keiner Richtung.
 * 3. `GET` und `DELETE` adressieren ueber die Abfragezeichenkette, `POST` und
 *    `PATCH` ueber den JSON-Koerper -- die Vereinheitlichung aus
 *    `route-support.server.ts`.
 * 4. Ein Pfad wird genau einmal kodiert. Ein zweites Mal, und die Adresse zeigt
 *    auf keine Datei.
 * 5. Als Freigabeziel steht nur zur Wahl, was `/api/files/share/recipients`
 *    liefert. Die Mandantengrenze zieht der Server; die Oberflaeche erweitert
 *    seine Auswahl nie -- auch nicht um eine Kennung, die sie sonst kennt.
 * 6. Aus einem Fehlercode wird eine uebersetzte Meldung, nie der rohe Code.
 */

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ShellHeaderInset,
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "@/components/shell/ShellHeaderInset";
import { AreaCreateProvider } from "@/components/shell/AreaCreateContext";
import { ShellCreateMenu } from "@/components/shell/ShellCreateMenu";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

import { FilesClient } from "../FilesClient";

let isMobile = false;

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => isMobile,
  useSimplaveLayout: () => (isMobile ? "phone" : "desktop"),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/files",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

/** `AppTable` beobachtet seinen Behaelter; jsdom kennt `ResizeObserver` nicht. */
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const T = de.files;

/**
 * Die Bereichsnamen kommen bereits uebersetzt aus `/api/files/spaces` -- der
 * Name des Unternehmens-Space traegt in oCIS die Mandanten-Kennung und darf die
 * Oberflaeche nie erreichen.
 */
const SPACES = [
  { id: "personal$1", name: T.spaces.personal, kind: "personal" },
  { id: "company$2", name: T.spaces.company, kind: "company" },
  { id: "cases", name: T.spaces.cases, kind: "cases" },
  { id: "shares$3", name: T.spaces.shared, kind: "shared" },
  { id: "outgoing", name: T.spaces.outgoing, kind: "outgoing" },
];

const CASE_ROW = {
  kind: "order" as const,
  entityId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  number: "A-1042",
  title: "Nordbau",
};

const FOLDER = {
  name: "Projekte",
  path: "Projekte",
  isFolder: true,
  sizeBytes: 12,
  modifiedAt: "2026-08-20T10:00:00.000Z",
  itemId: "personal$1!a",
  shared: false,
};

/** Name mit Leerzeichen und `#`: beides faellt bei doppelter Kodierung auf. */
const FILE = {
  name: "Angebot #1.pdf",
  path: "Angebot #1.pdf",
  isFolder: false,
  sizeBytes: 2048,
  modifiedAt: "2026-08-19T09:00:00.000Z",
  itemId: "personal$1!b",
  shared: true,
};

const ZIP = {
  name: "archiv.zip",
  path: "archiv.zip",
  isFolder: false,
  sizeBytes: 100,
  modifiedAt: FILE.modifiedAt,
  itemId: "personal$1!zip",
  shared: false,
};

/** Die Datei, die der Upload-Test auswaehlt -- klein und mit bekannter Groesse. */
const UPLOAD_FILE = new File([new Uint8Array([1, 2, 3, 4, 5])], "Notiz.txt");

const NESTED_FILE = {
  name: "Bericht.txt",
  path: "Projekte/Bericht.txt",
  isFolder: false,
  sizeBytes: 512,
  modifiedAt: "2026-08-18T08:00:00.000Z",
  itemId: "personal$1!c",
  shared: false,
};

/**
 * Die Auswahlliste, wie `/api/files/share/recipients` sie liefert: schon auf
 * den eigenen Mandanten begrenzt und ohne die eigene Person. Der Dialog nimmt
 * sie, wie sie kommt.
 */
const RECIPIENTS = [
  { id: "11111111-1111-4111-8111-111111111111", displayName: "Bea Berg" },
  { id: "22222222-2222-4222-8222-222222222222", displayName: "Cem Celik" },
];

/** Eine Kennung, die die Route **nicht** anbietet -- etwa ein fremder Mandant. */
const FOREIGN_PROFILE_ID = "33333333-3333-4333-8333-333333333333";

/** Eine bestehende Freigabe: der Dialog zeigt sie und kann sie entziehen. */
const SHARES = [{ permissionId: "perm-1", displayName: "Cem Celik", role: "viewer" }];

/** Eine eigene ausgehende Freigabe, wie `/api/files/shares` sie liefert. */
const OUTGOING_SHARE = {
  driveId: "personal$1",
  path: "Projekte",
  name: "Projekte",
  isFolder: true,
  spaceKind: "personal" as const,
  recipients: [{ permissionId: "perm-1", displayName: "Cem Celik", role: "viewer" as const }],
};

type Call = { url: string; method: string; body: unknown };

let calls: Call[] = [];

type Handler = (url: URL, init: RequestInit | undefined) => { status?: number; json: unknown };

let handler: Handler;

/** Antwortet wie die Routen: JSON, und im Fehlerfall `{ error: <code> }`. */
function installFetch(next: Handler) {
  handler = next;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, "http://localhost");
      calls.push({
        url: input,
        method: init?.method ?? "GET",
        body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      });
      const result = handler(url, init);
      const status = result.status ?? 200;
      return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => result.json,
      } as Response;
    }),
  );
}

/** Der Normalfall: vier Bereiche, der persoenliche mit Ordner und Datei. */
function defaultHandler(): Handler {
  return (url, init) => {
    if (url.pathname === "/api/files/spaces") return { json: { spaces: SPACES } };
    if (url.pathname === "/api/files/cases") return { json: { cases: [CASE_ROW] } };
    if (url.pathname === "/api/files/cases/entries") {
      return { json: { entries: [FILE], case: CASE_ROW } };
    }
    if (url.pathname === "/api/files/shares") return { json: { shares: [OUTGOING_SHARE] } };
    if (url.pathname === "/api/files/share/recipients") {
      return { json: { recipients: RECIPIENTS } };
    }
    // Erteilen und Entziehen antworten wie die Route: nur eine Bestaetigung.
    if (url.pathname === "/api/files/share") {
      return (init?.method ?? "GET") === "GET" ? { json: { shares: SHARES } } : { json: { ok: true } };
    }
    // Die beiden Upload-Routen: eine Sitzung und ein Abschnitt, der die ganze
    // Datei bestaetigt. Der Versatz selbst ist in
    // `src/lib/files/__tests__/upload-client.test.ts` geprueft.
    if (url.pathname === "/api/files/upload") {
      return { json: { sessionId: "sitzung-1", offset: 0 } };
    }
    if (url.pathname.startsWith("/api/files/upload/")) {
      return { json: { offset: UPLOAD_FILE.size } };
    }
    if (url.pathname === "/api/files/list") {
      const path = url.searchParams.get("path") ?? "";
      if (path === "Projekte") return { json: { entries: [NESTED_FILE] } };
      if (path === "") return { json: { entries: [FOLDER, FILE] } };
      return { json: { entries: [] } };
    }
    return { json: {} };
  };
}

function HeaderSlot() {
  return <div>{useShellHeaderInsetRender()}</div>;
}

function renderExplorer(canWrite = true, canShare = true) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <AreaCreateProvider grantedPermissions={canWrite ? ["files.write"] : []}>
        <ShellHeaderInsetProvider>
          <HeaderSlot />
          <ShellHeaderInset order={-40}>
            <ShellCreateMenu />
          </ShellHeaderInset>
          <FilesClient canWrite={canWrite} canShare={canShare} />
        </ShellHeaderInsetProvider>
      </AreaCreateProvider>
    </I18nProvider>,
  );
}

/** Wartet, bis die erste Ordnerliste da ist -- danach steht die Oberflaeche. */
async function renderLoaded(canWrite = true, canShare = true) {
  const view = renderExplorer(canWrite, canShare);
  await screen.findByRole("button", { name: FILE.name });
  return view;
}

function openCreateMenuItem(label: string) {
  fireEvent.click(screen.getByRole("button", { name: de.common.create }));
  fireEvent.click(screen.getByRole("button", { name: label }));
}

const listCalls = () => calls.filter((call) => call.url.startsWith("/api/files/list"));

const shareCalls = () => calls.filter((call) => call.url.startsWith("/api/files/share"));

/** Die Freigaben eines Elements werden ueber `GET` mit Abfragezeichenkette gelesen. */
const shareReadCalls = () =>
  shareCalls().filter((call) => call.method === "GET" && call.url.startsWith("/api/files/share?"));

/**
 * Die Aktionen einer Zeile stehen im ⋮-Menü (0 = Ordner, 1 = Datei).
 * Liefert die Beschriftungen der Einträge und schließt das Menü wieder nicht:
 * ein anschließender Klick auf einen Eintrag geht über `clickRowAction`.
 */
async function rowActionLabels(index: number): Promise<string[]> {
  fireEvent.click(screen.getAllByRole("button", { name: T.actions.more })[index]);
  const menu = await screen.findByRole("menu");
  const labels = within(menu)
    .getAllByRole("menuitem")
    .map((item) => item.textContent ?? "");
  fireEvent.keyDown(menu, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  return labels;
}

async function clickRowAction(index: number, label: string) {
  fireEvent.click(screen.getAllByRole("button", { name: T.actions.more })[index]);
  const menu = await screen.findByRole("menu");
  fireEvent.click(within(menu).getByRole("menuitem", { name: label }));
}

/**
 * Oeffnet den Dialog fuer die **Datei** -- die zweite Zeile der Liste.
 *
 * Gewartet wird auf den Dialog und danach auf seinen geladenen Inhalt: vorher
 * stehen weder Auswahlliste noch bestehende Freigaben.
 */
async function openShareDialog() {
  await clickRowAction(1, T.actions.share);
  const dialog = await screen.findByRole("dialog");
  await waitFor(() => expect(shareReadCalls()).not.toHaveLength(0));
  return dialog;
}

beforeEach(() => {
  calls = [];
  isMobile = false;
  // Beide Marken stehen hier und nicht auf Modulebene: `unstubAllGlobals` unten
  // nimmt sie nach jedem Fall wieder zurueck.
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  installFetch(defaultHandler());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("FilesClient: Bereiche", () => {
  it("zeigt die Bereiche mit den Namen aus der Antwort", async () => {
    renderExplorer();

    const nav = await screen.findByRole("navigation", { name: T.title });
    const names = within(nav)
      .getAllByRole("button")
      .map((tab) => tab.textContent);
    expect(names).toEqual([
      T.spaces.personal,
      T.spaces.company,
      T.spaces.cases,
      T.spaces.shared,
      T.spaces.outgoing,
    ]);
  });

  it("laedt beim Start den persoenlichen Bereich mit leerem Pfad", async () => {
    await renderLoaded();

    expect(listCalls()).toHaveLength(1);
    const url = new URL(listCalls()[0].url, "http://localhost");
    expect(url.searchParams.get("driveId")).toBe("personal$1");
    expect(url.searchParams.get("path")).toBe("");
  });

  it("oeffnet driveId und path aus der URL", async () => {
    vi.stubGlobal("location", { search: "?driveId=company%242&path=Projekte" });
    renderExplorer();
    await waitFor(() => {
      const listed = listCalls().map((call) => new URL(call.url, "http://localhost"));
      expect(
        listed.some(
          (url) =>
            url.searchParams.get("driveId") === "company$2" &&
            url.searchParams.get("path") === "Projekte",
        ),
      ).toBe(true);
    });
    await screen.findByRole("button", { name: NESTED_FILE.name });
  });

  it("setzt den Pfad beim Wechsel des Bereichs auf leer zurueck", async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole("button", { name: FOLDER.name }));
    await screen.findByRole("button", { name: NESTED_FILE.name });

    fireEvent.click(screen.getByRole("button", { name: T.spaces.company }));

    await waitFor(() => {
      const last = new URL(listCalls().at(-1)!.url, "http://localhost");
      expect(last.searchParams.get("driveId")).toBe("company$2");
      expect(last.searchParams.get("path")).toBe("");
    });
  });

  it("laedt Meine Freigaben ueber /api/files/shares, nie als Drive", async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole("button", { name: T.spaces.outgoing }));

    await screen.findByRole("button", { name: OUTGOING_SHARE.name });
    expect(calls.some((call) => call.url.startsWith("/api/files/shares"))).toBe(true);
    expect(
      calls.some((call) => {
        if (!call.url.startsWith("/api/files/list")) return false;
        return new URL(call.url, "http://localhost").searchParams.get("driveId") === "outgoing";
      }),
    ).toBe(false);
    expect(screen.queryByRole("button", { name: T.actions.newFolder })).toBeNull();
    expect(screen.queryByRole("button", { name: T.actions.upload })).toBeNull();
    expect(screen.getByText(`Cem Celik (${T.share.roleViewer})`)).toBeTruthy();
  });

  it("laedt Vorgaenge ueber /api/files/cases, nie als Drive", async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole("button", { name: T.spaces.cases }));

    await screen.findByRole("button", { name: CASE_ROW.number });
    expect(calls.some((call) => call.url.startsWith("/api/files/cases"))).toBe(true);
    expect(
      calls.some((call) => {
        if (!call.url.startsWith("/api/files/list")) return false;
        return new URL(call.url, "http://localhost").searchParams.get("driveId") === "cases";
      }),
    ).toBe(false);
    expect(screen.queryByRole("button", { name: T.actions.newFolder })).toBeNull();
    expect(screen.queryByRole("button", { name: T.actions.upload })).toBeNull();
  });

  it("oeffnet einen Fall ueber /api/files/cases/entries", async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole("button", { name: T.spaces.cases }));
    await screen.findByRole("button", { name: CASE_ROW.number });
    fireEvent.click(screen.getByRole("button", { name: CASE_ROW.number }));
    await screen.findByRole("button", { name: FILE.name });
    expect(calls.some((call) => call.url.startsWith("/api/files/cases/entries"))).toBe(true);
    openCreateMenuItem(T.actions.newFolder);
    expect(await screen.findByRole("textbox")).toBeTruthy();
  });

  it("springt aus Meine Freigaben in den echten Bereich", async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole("button", { name: T.spaces.outgoing }));
    await screen.findByRole("button", { name: OUTGOING_SHARE.name });

    fireEvent.click(screen.getByRole("button", { name: OUTGOING_SHARE.name }));

    await screen.findByRole("button", { name: NESTED_FILE.name });
    const last = new URL(listCalls().at(-1)!.url, "http://localhost");
    expect(last.searchParams.get("driveId")).toBe("personal$1");
    expect(last.searchParams.get("path")).toBe("Projekte");
  });
});

describe("FilesClient: Navigation", () => {
  it("wiederholt den Bereichsnamen an der Wurzel nicht, die Tabs tragen ihn", async () => {
    await renderLoaded();

    expect(screen.queryByRole("navigation", { name: "breadcrumb" })).toBeNull();
    expect(screen.getByRole("button", { name: T.spaces.personal })).toBeTruthy();
  });

  it("steigt beim Klick auf einen Ordner ab und zeigt ihn in den Brotkrumen", async () => {
    await renderLoaded();

    fireEvent.click(screen.getByRole("button", { name: FOLDER.name }));

    await screen.findByRole("button", { name: NESTED_FILE.name });
    const last = new URL(listCalls().at(-1)!.url, "http://localhost");
    expect(last.searchParams.get("path")).toBe("Projekte");

    const crumbs = screen.getByRole("navigation", { name: "breadcrumb" });
    expect(within(crumbs).getByText(FOLDER.name)).toBeTruthy();
  });

  it("springt ueber die Brotkrume zurueck zur Wurzel des Bereichs", async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole("button", { name: FOLDER.name }));
    await screen.findByRole("button", { name: NESTED_FILE.name });

    const crumbs = screen.getByRole("navigation", { name: "breadcrumb" });
    fireEvent.click(within(crumbs).getByRole("button", { name: T.spaces.personal }));

    await screen.findByRole("button", { name: FILE.name });
    expect(new URL(listCalls().at(-1)!.url, "http://localhost").searchParams.get("path")).toBe("");
  });

  it("kodiert Bereich und Pfad im Download genau einmal", async () => {
    await renderLoaded();

    // Herunterladen ist ein Menüeintrag, der einen unsichtbaren Verweis klickt.
    const downloads: string[] = [];
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloads.push(this.getAttribute("href") ?? "");
      });
    await clickRowAction(1, T.actions.download);
    click.mockRestore();
    expect(downloads).toHaveLength(1);
    const raw = downloads[0];
    const href = new URL(raw, "http://localhost");
    expect(href.pathname).toBe("/api/files/download");
    // Aus der Adresse zurueckgelesen muessen wieder genau die Werte
    // herauskommen, die die Liste geliefert hat.
    expect(href.searchParams.get("driveId")).toBe("personal$1");
    expect(href.searchParams.get("path")).toBe(FILE.path);
    // Und roh betrachtet genau einmal kodiert -- `%2523` waere zweimal.
    expect(raw).toContain("Angebot%20%231.pdf");
  });

  it("bietet fuer einen Ordner keinen Download an", async () => {
    await renderLoaded();

    expect(screen.queryByRole("link", { name: FOLDER.name })).toBeNull();
  });

  it("oeffnet die Vorschau statt herunterzuladen", async () => {
    await renderLoaded();

    fireEvent.click(screen.getByRole("button", { name: FILE.name }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: FILE.name })).toBeTruthy();
    const frame = dialog.querySelector("iframe");
    expect(frame?.getAttribute("src")).toContain("/api/files/download");
    expect(frame?.getAttribute("src")).toContain("inline=1");
    expect(frame?.getAttribute("src")).toContain("Angebot%20%231.pdf");
    expect(within(dialog).getByRole("button", { name: T.preview.openDownload })).toBeTruthy();
    expect(within(dialog).queryByRole("link", { name: T.preview.openInOffice })).toBeNull();
  });

  it("laedt ein ZIP herunter statt den Vorschau-Dialog zu oeffnen", async () => {
    const base = defaultHandler();
    installFetch((url, init) => {
      if (url.pathname === "/api/files/list" && (url.searchParams.get("path") ?? "") === "") {
        return { json: { entries: [FOLDER, ZIP] } };
      }
      return base(url, init);
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    renderExplorer();
    fireEvent.click(await screen.findByRole("button", { name: ZIP.name }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });

  it("schliesst eine offene Vorschau beim ZIP-Klick und startet den Download", async () => {
    const base = defaultHandler();
    installFetch((url, init) => {
      if (url.pathname === "/api/files/list" && (url.searchParams.get("path") ?? "") === "") {
        return { json: { entries: [FOLDER, FILE, ZIP] } };
      }
      return base(url, init);
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    renderExplorer();
    const zipButton = await screen.findByRole("button", { name: ZIP.name });
    fireEvent.click(await screen.findByRole("button", { name: FILE.name }));
    await screen.findByRole("dialog");
    fireEvent.click(zipButton);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });

  it("zeigt beim Zeigen auf einen Eintrag, mit wem er geteilt ist", async () => {
    await renderLoaded();
    expect(shareReadCalls()).toHaveLength(0);

    fireEvent.pointerEnter(screen.getByRole("button", { name: FILE.name }));

    await waitFor(() => expect(shareReadCalls()).not.toHaveLength(0));
    const url = new URL(shareReadCalls()[0].url, "http://localhost");
    expect(url.pathname).toBe("/api/files/share");
    expect(url.searchParams.get("driveId")).toBe("personal$1");
    expect(url.searchParams.get("path")).toBe(FILE.path);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: FILE.name }).getAttribute("title")).toBe(
        "Geteilt mit Cem Celik",
      );
    });
  });

  it("fragt Freigaben ohne files.share nicht an", async () => {
    await renderLoaded(true, false);

    fireEvent.pointerEnter(screen.getByRole("button", { name: FILE.name }));

    expect(shareReadCalls()).toHaveLength(0);
  });

  it("zeigt an einem nicht geteilten Ordner keinen Teilen-Hinweis", async () => {
    await renderLoaded();

    const folder = screen.getByRole("button", { name: FOLDER.name });
    expect(folder.getAttribute("title")).toBeNull();
    fireEvent.pointerEnter(folder);
    expect(shareReadCalls()).toHaveLength(0);
  });
});

describe("FilesClient: Rechte", () => {
  it("zeigt ohne files.write keinen Knopf, der schreibt", async () => {
    const { container } = await renderLoaded(false);

    expect(screen.queryByRole("button", { name: T.actions.newFolder })).toBeNull();
    expect(screen.queryByRole("button", { name: T.actions.upload })).toBeNull();
    for (const row of [0, 1]) {
      const labels = await rowActionLabels(row);
      expect(labels).not.toContain(T.actions.rename);
      expect(labels).not.toContain(T.actions.delete);
    }
    // Und keine Dateiauswahl, die sich auch ohne Knopf ausloesen liesse.
    expect(container.querySelector('input[type="file"]')).toBeNull();
    // Lesen bleibt vollstaendig moeglich.
    expect(screen.getByRole("button", { name: FILE.name })).toBeTruthy();
  });

  it("zeigt mit files.write Anlegen ueber Erstellen und versteckte Dateiauswahl", async () => {
    const { container } = await renderLoaded(true);

    expect(screen.getByRole("button", { name: de.common.create })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: de.common.create }));
    expect(screen.getByRole("button", { name: T.actions.newFolder })).toBeTruthy();
    expect(screen.getByRole("button", { name: T.actions.upload })).toBeTruthy();
    expect(container.querySelector('input[type="file"]')).toBeTruthy();
    for (const row of [0, 1]) {
      const labels = await rowActionLabels(row);
      expect(labels).toContain(T.actions.rename);
      expect(labels).toContain(T.actions.delete);
    }
  });

  it("haelt Hochladen auf dem Handy versteckt und ohne native Beschriftung", async () => {
    isMobile = true;
    renderExplorer(true);
    await screen.findByRole("button", { name: de.common.create });

    expect(screen.queryByRole("button", { name: T.actions.upload })).toBeNull();
    expect(screen.queryByText(/keine Datei ausgewählt/i)).toBeNull();
    const fileInput = document.querySelector('input[type="file"]');
    expect(fileInput).toBeTruthy();
    expect(fileInput?.className).toContain("opacity-0");
    expect(fileInput?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("FilesClient: Dateioperationen", () => {
  it("öffnet Neuer Ordner als rechte Hug-Leiste", async () => {
    await renderLoaded();
    openCreateMenuItem(T.actions.newFolder);

    const sheet = document.querySelector('[data-slot="sheet-content"]');
    expect(sheet?.getAttribute("data-side")).toBe("right");
    expect(sheet?.getAttribute("data-fit")).toBe("hug");
    expect(document.querySelector(".form-dialog-shell")).toBeNull();

    const scroll = sheet?.querySelector(".overflow-y-auto");
    expect(scroll?.className).toMatch(/\bpx-4\b/);
    expect(scroll?.className.split(/\s+/)).not.toContain("p-1");
    expect(screen.getByRole("textbox")).toBeTruthy();
  });

  it("legt einen Ordner ueber den JSON-Koerper an und laedt die Liste neu", async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole("button", { name: FOLDER.name }));
    await screen.findByRole("button", { name: NESTED_FILE.name });

    openCreateMenuItem(T.actions.newFolder);
    fireEvent.change(await screen.findByRole("textbox"), { target: { value: "Neu" } });
    const sheet = document.querySelector('[data-slot="sheet-content"]') as HTMLElement;
    fireEvent.click(within(sheet).getByRole("button", { name: de.common.create }));

    await waitFor(() => {
      const created = calls.find((call) => call.url === "/api/files/folder");
      expect(created).toBeTruthy();
      expect(created!.method).toBe("POST");
      // Der Pfad steht im Koerper, nicht in der Adresse: ein Pfad in der
      // Abfragezeichenkette landet in Server- und Proxy-Protokollen.
      expect(created!.body).toEqual({ driveId: "personal$1", path: "Projekte", name: "Neu" });
    });
    // Nach dem Anlegen wird der aktuelle Ordner neu gelesen.
    await waitFor(() => {
      expect(new URL(listCalls().at(-1)!.url, "http://localhost").searchParams.get("path")).toBe(
        "Projekte",
      );
    });
  });

  it("benennt ueber den JSON-Koerper um und schickt nur den neuen Namen", async () => {
    await renderLoaded();

    await clickRowAction(1, T.actions.rename);
    fireEvent.change(await screen.findByRole("textbox"), { target: { value: "Angebot #2.pdf" } });
    fireEvent.click(screen.getByRole("button", { name: de.common.save }));

    await waitFor(() => {
      const renamed = calls.find((call) => call.url === "/api/files/entry");
      expect(renamed).toBeTruthy();
      expect(renamed!.method).toBe("PATCH");
      expect(renamed!.body).toEqual({
        driveId: "personal$1",
        path: FILE.path,
        newName: "Angebot #2.pdf",
      });
    });
  });

  it("loescht ueber die Abfragezeichenkette und fragt vorher nach", async () => {
    const confirmed = vi.spyOn(window, "confirm").mockReturnValue(true);
    await renderLoaded();

    await clickRowAction(0, T.actions.delete);

    await waitFor(() => {
      const removed = calls.find((call) => call.method === "DELETE");
      expect(removed).toBeTruthy();
      const url = new URL(removed!.url, "http://localhost");
      expect(url.pathname).toBe("/api/files/entry");
      expect(url.searchParams.get("driveId")).toBe("personal$1");
      expect(url.searchParams.get("path")).toBe(FOLDER.path);
      expect(removed!.body).toBeUndefined();
    });
    expect(confirmed).toHaveBeenCalledWith(de.common.confirmDelete);
  });

  function dropFiles(target: Element, files: File[]) {
    const dataTransfer = {
      files,
      types: ["Files"],
      items: files.map((file) => ({
        kind: "file",
        type: file.type,
        getAsFile: () => file,
      })),
    };
    fireEvent.dragOver(target, { dataTransfer });
    fireEvent.drop(target, { dataTransfer });
  }

  it("nimmt eine auf die Tabelle abgelegte Datei im offenen Ordner an", async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole("button", { name: FOLDER.name }));
    await screen.findByRole("button", { name: NESTED_FILE.name });

    const zone = document.querySelector('[data-slot="files-drop-zone"]');
    expect(zone).toBeTruthy();
    dropFiles(zone!, [UPLOAD_FILE]);

    await waitFor(() => {
      const opened = calls.find((call) => call.url === "/api/files/upload");
      expect(opened).toBeTruthy();
      expect(opened!.method).toBe("POST");
      expect(opened!.body).toEqual({
        driveId: "personal$1",
        path: FOLDER.path,
        name: UPLOAD_FILE.name,
        sizeBytes: UPLOAD_FILE.size,
      });
    });
    await waitFor(() => {
      expect(listCalls().filter((call) => call.url.includes("Projekte")).length).toBeGreaterThan(1);
    });
  });

  it("legt ohne files.write nichts ab", async () => {
    await renderLoaded(false);
    const zone = document.querySelector('[data-slot="files-drop-zone"]');
    expect(zone).toBeTruthy();
    dropFiles(zone!, [UPLOAD_FILE]);
    expect(calls.some((call) => call.url === "/api/files/upload")).toBe(false);
  });

  it("laedt eine gewaehlte Datei in den offenen Ordner und liest die Liste neu", async () => {
    const { container } = await renderLoaded();
    fireEvent.click(screen.getByRole("button", { name: FOLDER.name }));
    await screen.findByRole("button", { name: NESTED_FILE.name });

    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [UPLOAD_FILE] },
    });

    await waitFor(() => {
      const opened = calls.find((call) => call.url === "/api/files/upload");
      expect(opened).toBeTruthy();
      expect(opened!.method).toBe("POST");
      // Ordner und Name reisen getrennt: der Server fuegt sie zusammen und
      // prueft dabei den Namen auf Trenner und Verzeichnisverweise.
      expect(opened!.body).toEqual({
        driveId: "personal$1",
        path: FOLDER.path,
        name: UPLOAD_FILE.name,
        sizeBytes: UPLOAD_FILE.size,
      });
    });

    await waitFor(() => {
      expect(calls.filter((call) => call.url.startsWith("/api/files/upload/"))).toHaveLength(1);
    });
    // Und danach steht die Liste des offenen Ordners frisch da.
    await waitFor(() => {
      expect(listCalls().filter((call) => call.url.includes("Projekte")).length).toBeGreaterThan(1);
    });
  });

  it("loescht nichts, wenn die Rueckfrage abgelehnt wird", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    await renderLoaded();

    await clickRowAction(0, T.actions.delete);

    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
  });
});

describe("FilesClient: Teilen", () => {
  it("zeigt ohne files.share keinen Weg zum Teilen", async () => {
    await renderLoaded(true, false);

    for (const row of [0, 1]) {
      expect(await rowActionLabels(row)).not.toContain(T.actions.share);
    }
    // Und ohne den Eintrag gibt es auch keinen Aufruf, der eine Freigabe
    // vorbereiten wuerde: die Auswahlliste der Kolleginnen bleibt ungelesen.
    expect(shareCalls()).toHaveLength(0);
  });

  it("bietet Teilen auch ohne Schreibrecht an -- es ist ein eigenes Recht", async () => {
    await renderLoaded(false, true);

    for (const row of [0, 1]) {
      const labels = await rowActionLabels(row);
      expect(labels).toContain(T.actions.share);
      expect(labels).not.toContain(T.actions.rename);
      expect(labels).not.toContain(T.actions.delete);
    }
  });

  it("liest Auswahlliste und bestehende Freigaben erst beim Oeffnen", async () => {
    await renderLoaded();
    expect(shareCalls()).toHaveLength(0);

    await openShareDialog();

    const recipients = shareCalls().find((call) =>
      call.url.startsWith("/api/files/share/recipients"),
    );
    expect(recipients).toBeTruthy();
    expect(recipients!.method).toBe("GET");

    const url = new URL(shareReadCalls()[0].url, "http://localhost");
    expect(url.pathname).toBe("/api/files/share");
    expect(url.searchParams.get("driveId")).toBe("personal$1");
    expect(url.searchParams.get("path")).toBe(FILE.path);
  });

  it("nennt das Element, um das es geht", async () => {
    await renderLoaded();
    const dialog = await openShareDialog();

    expect(within(dialog).getByText(T.share.title)).toBeTruthy();
    expect(within(dialog).getByText(FILE.name)).toBeTruthy();
  });

  it("bietet als Ziel nur an, was die Route liefert", async () => {
    await renderLoaded();
    const dialog = await openShareDialog();

    const select = within(dialog).getByLabelText(T.share.person) as HTMLSelectElement;
    // Der leere Wert ist die Aufforderung zu waehlen, nicht ein Ziel.
    expect([...select.options].map((option) => option.value)).toEqual([
      "",
      ...RECIPIENTS.map((recipient) => recipient.id),
    ]);
    expect([...select.options].slice(1).map((option) => option.textContent)).toEqual(
      RECIPIENTS.map((recipient) => recipient.displayName),
    );
    // Eine Kennung, die die Route nicht angeboten hat, laesst sich nicht
    // waehlen -- die Mandantengrenze zieht der Server, und der Dialog
    // erweitert sie nicht.
    fireEvent.change(select, { target: { value: FOREIGN_PROFILE_ID } });
    expect(select.value).not.toBe(FOREIGN_PROFILE_ID);
  });

  it("beschriftet die beiden Rollen mit eigenen Texten statt mit denen aus oCIS", async () => {
    await renderLoaded();
    const dialog = await openShareDialog();

    const select = within(dialog).getByLabelText(T.share.role) as HTMLSelectElement;
    expect([...select.options].map((option) => option.value)).toEqual(["viewer", "editor"]);
    expect([...select.options].map((option) => option.textContent)).toEqual([
      T.share.roleViewer,
      T.share.roleEditor,
    ]);
    // Die Rollennamen aus oCIS sind englisch und mehrdeutig ("Can edit" heisst
    // fuer Ordner und Dateien verschiedene Rollen). Keiner davon wird gezeigt.
    expect(within(dialog).queryByText(/can (edit|view)/iu)).toBeNull();
    // Ansehen steht vorn und ist vorgewaehlt: das geringere Recht.
    expect(select.value).toBe("viewer");
  });

  it("erteilt ueber den JSON-Koerper und liest die Freigaben danach neu", async () => {
    await renderLoaded();
    const dialog = await openShareDialog();
    const readsBefore = shareReadCalls().length;

    fireEvent.change(within(dialog).getByLabelText(T.share.person), {
      target: { value: RECIPIENTS[0].id },
    });
    fireEvent.change(within(dialog).getByLabelText(T.share.role), {
      target: { value: "editor" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: T.actions.share }));

    await waitFor(() => {
      const granted = shareCalls().find((call) => call.method === "POST");
      expect(granted).toBeTruthy();
      // Kein Pfad in der Adresse -- er stuende sonst in Server- und
      // Proxy-Protokollen. Und keine Art des Elements: die sieht der Server am
      // Elternordner nach, statt sie dem Browser abzunehmen.
      expect(granted!.url).toBe("/api/files/share");
      expect(granted!.body).toEqual({
        driveId: "personal$1",
        path: FILE.path,
        profileId: RECIPIENTS[0].id,
        role: "editor",
      });
    });
    await waitFor(() => expect(shareReadCalls().length).toBeGreaterThan(readsBefore));
  });

  it("teilt nichts, solange keine Person gewaehlt ist", async () => {
    await renderLoaded();
    const dialog = await openShareDialog();

    fireEvent.click(within(dialog).getByRole("button", { name: T.actions.share }));

    expect(shareCalls().some((call) => call.method === "POST")).toBe(false);
  });

  it("zeigt die bestehende Freigabe mit uebersetzter Rolle", async () => {
    await renderLoaded();
    const dialog = await openShareDialog();

    const rows = await waitFor(() => {
      const found = within(dialog).getAllByRole("listitem");
      expect(found).toHaveLength(SHARES.length);
      return found;
    });
    expect(rows[0].textContent).toContain(SHARES[0].displayName);
    expect(rows[0].textContent).toContain(T.share.roleViewer);
    expect(rows[0].textContent).not.toContain("viewer");
  });

  it("zeigt eine Freigabe ohne Namen als unbekannte Person, nicht als leere Zeile", async () => {
    installFetch((url, init) => {
      if (url.pathname === "/api/files/share" && url.searchParams.has("driveId")) {
        return {
          json: { shares: [{ permissionId: "perm-leer", displayName: "", role: "viewer" }] },
        };
      }
      return defaultHandler()(url, init);
    });
    await renderLoaded();
    const dialog = await openShareDialog();
    const rows = await waitFor(() => {
      const found = within(dialog).getAllByRole("listitem");
      expect(found).toHaveLength(1);
      return found;
    });
    expect(rows[0].textContent).toContain(T.share.unknownPerson);
    expect(rows[0].textContent).toContain(T.share.roleViewer);
  });

  it("entzieht ueber die Abfragezeichenkette und liest danach neu", async () => {
    await renderLoaded();
    const dialog = await openShareDialog();
    const revoke = await within(dialog).findByRole("button", { name: T.share.revoke });
    const readsBefore = shareReadCalls().length;

    fireEvent.click(revoke);

    await waitFor(() => {
      const revoked = shareCalls().find((call) => call.method === "DELETE");
      expect(revoked).toBeTruthy();
      const url = new URL(revoked!.url, "http://localhost");
      expect(url.pathname).toBe("/api/files/share");
      expect(url.searchParams.get("driveId")).toBe("personal$1");
      expect(url.searchParams.get("path")).toBe(FILE.path);
      expect(url.searchParams.get("permissionId")).toBe(SHARES[0].permissionId);
      expect(revoked!.body).toBeUndefined();
    });
    await waitFor(() => expect(shareReadCalls().length).toBeGreaterThan(readsBefore));
  });

  it("zeigt einen leeren Freigabestand als Hinweis, nicht als Fehler", async () => {
    installFetch((url, init) => {
      if (url.pathname === "/api/files/share/recipients") {
        return { json: { recipients: RECIPIENTS } };
      }
      if (url.pathname === "/api/files/share") {
        return (init?.method ?? "GET") === "GET" ? { json: { shares: [] } } : { json: { ok: true } };
      }
      return defaultHandler()(url, init);
    });
    await renderLoaded();
    const dialog = await openShareDialog();

    expect(await within(dialog).findByText(T.share.none)).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: T.share.revoke })).toBeNull();
  });

  it("uebersetzt einen abgewiesenen Versuch und zeigt nie den rohen Code", async () => {
    installFetch((url, init) => {
      if (url.pathname === "/api/files/share/recipients") {
        return { json: { recipients: RECIPIENTS } };
      }
      if (url.pathname === "/api/files/share") {
        return (init?.method ?? "GET") === "GET"
          ? { json: { shares: [] } }
          : { status: 403, json: { error: "share_cross_tenant" } };
      }
      return defaultHandler()(url, init);
    });
    await renderLoaded();
    const dialog = await openShareDialog();

    fireEvent.change(within(dialog).getByLabelText(T.share.person), {
      target: { value: RECIPIENTS[0].id },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: T.actions.share }));

    expect(await within(dialog).findByText(T.errors.share_cross_tenant)).toBeTruthy();
    expect(within(dialog).queryByText("share_cross_tenant")).toBeNull();
  });

  it("meldet einen unbekannten Code als Sammelmeldung, nicht als Schluessel", async () => {
    installFetch((url, init) => {
      if (url.pathname === "/api/files/share/recipients") {
        return { json: { recipients: RECIPIENTS } };
      }
      if (url.pathname === "/api/files/share") return { status: 500, json: { error: "gibt-es-nicht" } };
      return defaultHandler()(url, init);
    });
    await renderLoaded();
    const dialog = await openShareDialog();

    expect(await within(dialog).findByText(T.errors.unknown)).toBeTruthy();
    expect(within(dialog).queryByText("files.errors.gibt-es-nicht")).toBeNull();
  });
});

describe("FilesClient: Fehlerverhalten", () => {
  it("zeigt bei ocis_unavailable das Banner statt einer leeren Tabelle", async () => {
    installFetch((url) => {
      if (url.pathname === "/api/files/spaces") return { json: { spaces: SPACES } };
      return { status: 502, json: { error: "ocis_unavailable" } };
    });
    renderExplorer();

    expect(await screen.findByText(T.offline)).toBeTruthy();
    expect(screen.queryByText(T.empty)).toBeNull();
  });

  it("zeigt das Banner auch, wenn schon die Bereichsabfrage scheitert", async () => {
    installFetch(() => ({ status: 502, json: { error: "ocis_unavailable" } }));
    renderExplorer();

    // Ohne Bereiche steht das Banner des Explorers selbst da, mit dem Hinweis zur
    // Einrichtung im selben Absatz.
    const banner = await screen.findByText((text) => text.startsWith(T.offline));
    expect(banner.textContent).toContain(T.offlineHint);
  });

  it("uebersetzt jeden anderen Fehlercode und zeigt ihn nie roh", async () => {
    installFetch((url) => {
      if (url.pathname === "/api/files/spaces") return { json: { spaces: SPACES } };
      return { status: 507, json: { error: "quota_exceeded" } };
    });
    renderExplorer();

    expect(await screen.findByText(T.errors.quota_exceeded)).toBeTruthy();
    expect(screen.queryByText("quota_exceeded")).toBeNull();
    // Der Ausfall-Fall ist ein anderer: hier bleibt die Tabelle stehen.
    expect(screen.queryByText(T.offline)).toBeNull();
  });

  it("meldet einen unbekannten Code als Sammelmeldung, nicht als Schluessel", async () => {
    installFetch((url) => {
      if (url.pathname === "/api/files/spaces") return { json: { spaces: SPACES } };
      return { status: 500, json: { error: "gibt-es-nicht" } };
    });
    renderExplorer();

    expect(await screen.findByText(T.errors.unknown)).toBeTruthy();
    expect(screen.queryByText("files.errors.gibt-es-nicht")).toBeNull();
  });

  it("zeigt den leeren Ordner als Hinweis und nicht als Ausfall", async () => {
    installFetch((url) => {
      if (url.pathname === "/api/files/spaces") return { json: { spaces: SPACES } };
      return { json: { entries: [] } };
    });
    renderExplorer();

    // Der Leer-Hinweis steht sichtbar und noch einmal als `sr-only`-Beschreibung.
    expect(await screen.findAllByText(T.empty)).not.toHaveLength(0);
    expect(screen.queryByText(T.offline)).toBeNull();
  });
});

describe("FilesClient: Mobile", () => {
  it("startet direkt im persoenlichen Bereich ohne Bereichsliste", async () => {
    isMobile = true;
    renderExplorer();

    const nav = await screen.findByRole("navigation", { name: T.title });
    expect(within(nav).getByRole("button", { name: T.spaces.personal })).toBeTruthy();
    expect(screen.queryByRole("list", { name: T.title })).toBeNull();
    expect(screen.queryByRole("button", { name: de.common.back })).toBeNull();
    await waitFor(() => expect(listCalls()).toHaveLength(1));
    expect(new URL(listCalls()[0].url, "http://localhost").searchParams.get("driveId")).toBe(
      "personal$1",
    );
    expect(screen.getByRole("button", { name: de.common.create })).toBeTruthy();
  });

  it("wechselt Bereiche nur ueber die Shell-Tabs", async () => {
    isMobile = true;
    renderExplorer();

    const nav = await screen.findByRole("navigation", { name: T.title });
    fireEvent.click(within(nav).getByRole("button", { name: T.spaces.company }));
    await waitFor(() => {
      expect(new URL(listCalls().at(-1)!.url, "http://localhost").searchParams.get("driveId")).toBe(
        "company$2",
      );
    });

    fireEvent.click(within(nav).getByRole("button", { name: T.spaces.personal }));
    await waitFor(() => {
      expect(new URL(listCalls().at(-1)!.url, "http://localhost").searchParams.get("driveId")).toBe(
        "personal$1",
      );
    });
    expect(screen.queryByRole("button", { name: de.common.back })).toBeNull();
    expect(screen.queryByRole("list", { name: T.title })).toBeNull();
  });

  it("wendet eine verspaetete Listenantwort nach Bereichswechsel nicht mehr an", async () => {
    isMobile = true;
    let releaseList: (result: { status?: number; json: unknown }) => void = () => {};
    const pendingList = new Promise<{ status?: number; json: unknown }>((resolve) => {
      releaseList = resolve;
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string, init?: RequestInit) => {
        const url = new URL(input, "http://localhost");
        calls.push({
          url: input,
          method: init?.method ?? "GET",
          body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
        });
        const result =
          url.pathname === "/api/files/list" &&
          url.searchParams.get("driveId") === "personal$1"
            ? await pendingList
            : defaultHandler()(url, init);
        const status = result.status ?? 200;
        return {
          ok: status >= 200 && status < 300,
          status,
          json: async () => result.json,
        } as Response;
      }),
    );

    renderExplorer();
    await waitFor(() => expect(listCalls()).toHaveLength(1));

    const nav = await screen.findByRole("navigation", { name: T.title });
    fireEvent.click(within(nav).getByRole("button", { name: T.spaces.company }));
    await waitFor(() => expect(listCalls().length).toBeGreaterThan(1));

    await act(async () => {
      releaseList({ status: 507, json: { error: "quota_exceeded" } });
    });

    expect(screen.queryByText(T.errors.quota_exceeded)).toBeNull();
  });
});
