/** @vitest-environment jsdom */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "@/components/shell/ShellHeaderInset";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import type { NoteFolderRow, NoteRow } from "@/lib/notes/types";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
  useSimplaveLayout: () => "desktop",
}));

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/notes",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

vi.mock("@/lib/query/query-scope", () => ({
  useQueryScope: () => ({ userId: "u1", tenantId: "t1" }),
}));

vi.mock("@/lib/query/use-rsc-seeded-query", () => ({
  useRscSeededQuery: ({ initialData }: { initialData: unknown }) => initialData,
}));

vi.mock("@/lib/ai/use-atlas-create-query", () => ({
  useAtlasCreateQuery: () => undefined,
}));

vi.mock("../actions", () => ({
  createNote: vi.fn(),
  createNoteAndLink: vi.fn(),
  createNoteLink: vi.fn(),
  createFolderLink: vi.fn(),
  createNoteFolder: vi.fn(),
  deleteNote: vi.fn(),
  deleteNoteFolder: vi.fn(),
  listLinkedSubjectIds: vi.fn(async () => ({ ok: true, folderIds: [], noteIds: [] })),
  renameNoteFolder: vi.fn(),
  restoreNote: vi.fn(),
  restoreNoteFolder: vi.fn(),
}));

vi.mock("@/components/notes/NoteEditor", () => ({
  NoteEditor: () => <div data-testid="note-editor" />,
}));
vi.mock("@/components/notes/NoteVersionsDialog", () => ({
  NoteVersionsDialog: () => null,
}));
vi.mock("@/components/notes/FolderLinksBar", () => ({
  FolderLinksBar: () => null,
}));
vi.mock("@/components/notes/NotePromptDialog", () => ({
  NotePromptDialog: () => null,
}));
vi.mock("@/components/notes/NoteLinkDialog", () => ({
  NoteLinkDialog: () => null,
}));

vi.mock("@/components/notes/DesignbookBoard", () => ({
  DesignbookBoard: () => <div data-testid="designbook-board" />,
}));

vi.mock("../board-actions", () => ({
  getDesignboard: vi.fn(async () => ({
    ok: true,
    title: "",
    document: { elements: [], files: {}, appState: {} },
  })),
  createDesignboard: vi.fn(async () => ({
    ok: true,
    board: { id: "board-1", title: "", updated_at: "2026-10-01T08:00:00.000Z" },
  })),
  saveDesignboard: vi.fn(async () => ({ ok: true })),
}));

import { NotesClient } from "../NotesClient";

const FOLDER: NoteFolderRow = {
  id: "folder-1",
  parent_id: null,
  scope: "personal",
  owner_id: "u1",
  name: "Projekte",
  ancestor_ids: [],
  sort_order: 0,
  deleted_at: null,
};

const NOTE: NoteRow = {
  id: "note-1",
  folder_id: "folder-1",
  owner_id: "u1",
  title: "Kickoff",
  editor_kind: "blocksuite",
  content_html: "",
  content_text: "",
  tags: [],
  inherit_shares: true,
  updated_at: "2026-08-20T10:00:00.000Z",
  updated_by: null,
  deleted_at: null,
  trashed_by_folder_cascade: false,
  ydoc_state: null,
};

function HeaderSlot() {
  return <div>{useShellHeaderInsetRender()}</div>;
}

function renderNotes(props?: { embedded?: boolean; boards?: { id: string; title: string; updated_at: string }[] }) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <NotesClient
          folders={[FOLDER]}
          notes={[NOTE]}
          attachments={[]}
          canWrite
          currentUserId="u1"
          folderOwnerNames={{}}
          embedded={props?.embedded}
          boards={props?.boards}
        />
      </ShellHeaderInsetProvider>
    </I18nProvider>,
  );
}

describe("NotesClient Designbook", () => {
  it("öffnet das Board und behält es beim Wechsel zurück zu Notizen", async () => {
    await act(async () => {
      renderNotes({
        boards: [{ id: "board-1", title: "Ablauf", updated_at: "2026-10-01T08:00:00.000Z" }],
      });
      await Promise.resolve();
    });

    fireEvent.click(screen.getByRole("button", { name: de.notes.sections.designbook }));
    expect(screen.getByRole("button", { name: "Ablauf" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: de.notes.designbook.newBoard }).length).toBeGreaterThan(0);
    expect(document.querySelector("[data-designbook-list]")?.className).toContain("md:flex");
    expect(screen.queryByText(de.notes.tree.personalRoot)).toBeNull();
    expect(document.querySelector("iframe")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: de.notes.sections.notes }));
    expect(screen.getByText(de.notes.tree.personalRoot)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ablauf" })).toBeTruthy();
  });

  it("zeigt den leeren Hinweis, wenn noch kein Board da ist", async () => {
    await act(async () => {
      renderNotes();
      await Promise.resolve();
    });

    fireEvent.click(screen.getByRole("button", { name: de.notes.sections.designbook }));
    expect(screen.getByText(de.notes.designbook.empty)).toBeTruthy();
  });

  it("blendet Designbook im eingebetteten Projekt-Wiki aus", async () => {
    await act(async () => {
      renderNotes({ embedded: true });
      await Promise.resolve();
    });

    expect(screen.queryByRole("button", { name: de.notes.sections.designbook })).toBeNull();
    expect(document.querySelector("iframe")).toBeNull();
    expect(screen.getByText(de.notes.tree.personalRoot)).toBeTruthy();
    expect(screen.getByText(de.files.columns.size)).toBeTruthy();
    expect(screen.queryByText(de.notes.emptyFolderHint)).toBeNull();
  });
});
