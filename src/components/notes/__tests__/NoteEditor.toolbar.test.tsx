/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => true,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("next/dynamic", () => ({
  default: () => () => <div data-testid="blocksuite-editor" />,
}));

vi.mock("@/app/(main)/dashboard/notes/actions", () => ({
  convertLegacyNoteToBlockSuite: vi.fn(),
  deleteNoteAttachment: vi.fn(),
  saveNoteUpdate: vi.fn(),
  uploadNoteAttachment: vi.fn(),
}));

vi.mock("@/components/notes/NoteLinksBar", () => ({
  NoteLinksBar: () => null,
}));

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { NoteEditor } from "../NoteEditor";

describe("NoteEditor toolbar", () => {
  it("zeigt Speichern und Anhang als Icons und Versionen in derselben Zeile", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <NoteEditor
            noteId="note-1"
            editorKind="blocksuite"
            initialHtml=""
            initialTitle="Kickoff"
            initialYdocState={null}
            canWrite
            foreignFolderOwnerName={null}
            attachments={[]}
            onOpenVersions={() => undefined}
            onMoveToTrash={() => undefined}
          />
      </I18nProvider>,
    );

    expect(screen.getByRole("button", { name: de.notes.saveNow })).toBeTruthy();
    expect(screen.getByRole("button", { name: de.notes.attachments.add })).toBeTruthy();
    expect(screen.getByRole("button", { name: de.notes.versions.open })).toBeTruthy();
    expect(screen.getByRole("button", { name: de.notes.trash.moveToTrash })).toBeTruthy();
  });
});
