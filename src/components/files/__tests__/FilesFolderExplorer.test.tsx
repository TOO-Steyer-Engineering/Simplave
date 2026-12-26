/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

import {
  FILES_ENTRY_DRAG_MIME,
  serializeFilesEntryDrag,
} from "@/lib/files/files-entry-drag";

import { FilesFolderExplorer } from "../FilesFolderExplorer";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const T = de.files;

const FOLDER = {
  name: "Mail",
  path: "Projekte/Haus-A/Mail",
  isFolder: true,
  sizeBytes: 0,
  modifiedAt: "2026-08-20T10:00:00.000Z",
  itemId: "company$2!mail",
  shared: false,
};

const FILE = {
  name: "plan.pdf",
  path: "Projekte/Haus-A/plan.pdf",
  isFolder: false,
  sizeBytes: 2048,
  modifiedAt: "2026-08-19T09:00:00.000Z",
  itemId: "company$2!plan",
  shared: false,
};

const NESTED_FILE = {
  name: "scan.pdf",
  path: "Projekte/Haus-A/Mail/scan.pdf",
  isFolder: false,
  sizeBytes: 512,
  modifiedAt: "2026-08-18T08:00:00.000Z",
  itemId: "company$2!scan",
  shared: false,
};

type Call = { url: string; method: string; body?: unknown };
let calls: Call[] = [];

function installFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, "http://localhost");
      const body =
        init?.body && typeof init.body === "string" ? JSON.parse(init.body) : undefined;
      calls.push({ url: input, method: init?.method ?? "GET", body });
      if (url.pathname === "/api/files/list") {
        const path = url.searchParams.get("path") ?? "";
        const entries =
          path === "Projekte/Haus-A/Mail" ? [NESTED_FILE] : path === "Projekte/Haus-A" ? [FOLDER, FILE] : [];
        return { ok: true, status: 200, json: async () => ({ entries }) } as Response;
      }
      return { ok: true, status: 200, json: async () => ({}) } as Response;
    }),
  );
}

function renderExplorer(canWrite = true, filesOpenHref: string | null = null) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <FilesFolderExplorer
        driveId="company$2"
        rootPath="Projekte/Haus-A"
        rootLabel="Haus A"
        canWrite={canWrite}
        canShare={false}
        filesOpenHref={filesOpenHref}
      />
    </I18nProvider>,
  );
}

async function renderLoaded(canWrite = true, filesOpenHref: string | null = null) {
  const view = renderExplorer(canWrite, filesOpenHref);
  await screen.findByRole("button", { name: FILE.name });
  return view;
}

const listCalls = () => calls.filter((call) => call.url.startsWith("/api/files/list"));

beforeEach(() => {
  calls = [];
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  installFetch();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("FilesFolderExplorer", () => {
  it("listet unter der Explorer-Wurzel, nicht der Space-Wurzel", async () => {
    await renderLoaded();

    expect(listCalls()).toHaveLength(1);
    const url = new URL(listCalls()[0].url, "http://localhost");
    expect(url.searchParams.get("driveId")).toBe("company$2");
    expect(url.searchParams.get("path")).toBe("Projekte/Haus-A");
    expect(screen.getByRole("button", { name: FOLDER.name })).toBeTruthy();
    expect(screen.getByRole("button", { name: FILE.name })).toBeTruthy();
    expect(screen.queryByText("Projekte/Haus-A/plan.pdf")).toBeNull();
  });

  it("haengt beim Ordnerklick den relativen Pfad an die Wurzel", async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole("button", { name: FOLDER.name }));
    await screen.findByRole("button", { name: NESTED_FILE.name });

    const last = new URL(listCalls().at(-1)!.url, "http://localhost");
    expect(last.searchParams.get("path")).toBe("Projekte/Haus-A/Mail");
  });

  it("zeigt ohne files.write keinen Schreibknopf", async () => {
    const { container } = await renderLoaded(false);
    expect(screen.queryByRole("button", { name: T.actions.upload })).toBeNull();
    expect(container.querySelector('input[type="file"]')).toBeNull();
    expect(screen.getByRole("button", { name: FILE.name })).toBeTruthy();
  });

  it("zeigt den Link in die Dateiablage", async () => {
    await renderLoaded(true, "/dashboard/files?driveId=company%242&path=Projekte%2FHaus-A");
    const link = screen.getByRole("link", { name: T.openInFiles });
    expect(link.getAttribute("href")).toBe(
      "/dashboard/files?driveId=company%242&path=Projekte%2FHaus-A",
    );
  });

  it("sendet targetFolder beim Verschieben", async () => {
    await renderLoaded();
    const payload = serializeFilesEntryDrag({ path: "plan.pdf", isFolder: false });
    const row = screen.getByRole("button", { name: FOLDER.name }).closest("tr")!;
    fireEvent.drop(row, {
      dataTransfer: {
        files: [],
        types: [FILES_ENTRY_DRAG_MIME],
        items: [],
        getData: (type: string) => (type === FILES_ENTRY_DRAG_MIME ? payload : ""),
      },
    });

    const patch = calls.find((call) => call.method === "PATCH");
    expect(patch).toBeTruthy();
    expect(patch!.url).toBe("/api/files/entry");
    expect(patch!.body).toEqual({
      driveId: "company$2",
      path: "Projekte/Haus-A/plan.pdf",
      targetFolder: "Projekte/Haus-A/Mail",
    });
  });

  it("verdoppelt Explorer-Pfade beim Verschieben in verschachtelten Ordnern nicht", async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole("button", { name: FOLDER.name }));
    await screen.findByRole("button", { name: NESTED_FILE.name });

    const payload = serializeFilesEntryDrag({ path: "Mail/scan.pdf", isFolder: false });
    fireEvent.drop(screen.getByRole("button", { name: "Haus A" }), {
      dataTransfer: {
        files: [],
        types: [FILES_ENTRY_DRAG_MIME],
        items: [],
        getData: (type: string) => (type === FILES_ENTRY_DRAG_MIME ? payload : ""),
      },
    });

    const patch = calls.find((call) => call.method === "PATCH");
    expect(patch).toBeTruthy();
    expect(patch!.body).toEqual({
      driveId: "company$2",
      path: "Projekte/Haus-A/Mail/scan.pdf",
      targetFolder: "Projekte/Haus-A",
    });
    expect(JSON.stringify(patch!.body)).not.toContain("Projekte/Haus-A/Projekte/Haus-A");
  });
});
