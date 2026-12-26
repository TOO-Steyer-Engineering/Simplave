/** @vitest-environment jsdom */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/i18n/I18nProvider";
import { ShellHeaderInsetProvider } from "@/components/shell/ShellHeaderInset";
import de from "@/i18n/messages/de";
import en from "@/i18n/messages/en";
import type { NoteFolderRow, NoteRow } from "@/lib/notes/types";

let isMobile = true;

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => isMobile,
  useSimplaveLayout: () => (isMobile ? "phone" : "desktop"),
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
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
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

const CHILD: NoteFolderRow = {
  id: "folder-2",
  parent_id: "folder-1",
  scope: "personal",
  owner_id: "u1",
  name: "Haus A",
  ancestor_ids: ["folder-1"],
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

function renderNotes() {
  return render(
    <I18nProvider locale="de" messages={de}>
      <ShellHeaderInsetProvider>
      <NotesClient
        folders={[FOLDER]}
        notes={[NOTE]}
        attachments={[]}
        canWrite
        currentUserId="u1"
        folderOwnerNames={{}}
      />
      </ShellHeaderInsetProvider>
    </I18nProvider>,
  );
}

beforeEach(() => {
  isMobile = true;
});

describe("NotesClient: Explorer", () => {
  it("zeigt an der Wurzel die Notizbücher und nicht die Notiz", async () => {
    await act(async () => {
      renderNotes();
      await Promise.resolve();
    });

    expect(screen.getByRole("button", { name: /Meine Notizen/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Unternehmen/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Papierkorb/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Projekte/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Kickoff/ })).toBeNull();
    expect(screen.queryByText(de.notes.emptyFolderHint)).toBeNull();
    expect(screen.queryByText(en.notes.emptyFolderHint)).toBeNull();
  });

  it("legt Neuer Ordner nicht als eigene Leiste an", async () => {
    await act(async () => {
      renderNotes();
      await Promise.resolve();
    });

    expect(screen.queryByRole("button", { name: de.notes.tree.newFolder })).toBeNull();
    expect(document.querySelector("[data-mobile-first-chrome]")).toBeNull();
  });

  it("steigt per Brotkrumen aus einem Ordner wieder zur Notizbuch-Ebene", async () => {
    await act(async () => {
      renderNotes();
      await Promise.resolve();
    });

    fireEvent.click(screen.getByRole("button", { name: /Meine Notizen/ }));
    fireEvent.click(screen.getByRole("button", { name: /Projekte/ }));
    expect(screen.getByRole("button", { name: /Kickoff/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: de.notes.title }));
    expect(screen.queryByRole("button", { name: /Kickoff/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Meine Notizen/ })).toBeTruthy();
  });

  it("öffnet einen Unterordner und kehrt über den Brotkrumen zum Elternordner zurück", async () => {
    await act(async () => {
      render(
        <I18nProvider locale="de" messages={de}>
          <ShellHeaderInsetProvider>
          <NotesClient
            folders={[FOLDER, CHILD]}
            notes={[NOTE]}
            attachments={[]}
            canWrite
            currentUserId="u1"
            folderOwnerNames={{}}
          />
          </ShellHeaderInsetProvider>
        </I18nProvider>,
      );
      await Promise.resolve();
    });

    fireEvent.click(screen.getByRole("button", { name: /Meine Notizen/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Projekte/ }));
    fireEvent.click(screen.getByRole("button", { name: /Haus A/ }));
    expect(screen.queryByRole("button", { name: /Kickoff/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Projekte$/ }));
    expect(screen.getByRole("button", { name: /Kickoff/ })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "breadcrumb" }).textContent).toContain(FOLDER.name);
    expect(screen.getByRole("navigation", { name: "breadcrumb" }).textContent).not.toContain(CHILD.name);
  });
});
