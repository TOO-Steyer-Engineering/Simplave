/** @vitest-environment jsdom */

import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { loadNotePreview } from "@/app/(main)/dashboard/notes/actions";
import { CollectionNotePreviewDialog } from "../CollectionNotePreviewDialog";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("@/app/(main)/dashboard/notes/actions", () => ({
  loadNotePreview: vi.fn(),
}));

vi.mock("@/components/notes/NoteEditor", () => ({
  NoteEditor: ({ initialTitle }: { initialTitle: string }) => (
    <div data-testid="note-editor">{initialTitle}</div>
  ),
}));

const noteId = "4686c2f1-e318-4e0c-b3bc-f23a5c749959";
const href = `/dashboard/notes?note=${noteId}`;

describe("CollectionNotePreviewDialog", () => {
  it("laedt die Notiz und bietet Oeffnen zur Notizseite", async () => {
    vi.mocked(loadNotePreview).mockResolvedValue({
      ok: true,
      note: {
        id: noteId,
        folder_id: "folder-1",
        owner_id: "user-1",
        title: "test",
        editor_kind: "blocksuite",
        content_html: "",
        content_text: "test",
        tags: [],
        inherit_shares: true,
        updated_at: "2026-09-08T00:00:00.000Z",
        updated_by: null,
        deleted_at: null,
        trashed_by_folder_cascade: false,
        ydoc_state: null,
      },
      attachments: [],
      canWrite: true,
    });

    render(
      <I18nProvider locale="de" messages={de}>
        <CollectionNotePreviewDialog noteId={noteId} href={href} onClose={() => {}} />
      </I18nProvider>,
    );

    expect((await screen.findByTestId("note-editor")).textContent).toBe("test");
    const open = screen.getByRole("button", { name: de.notes.links.openNote });
    expect(open.getAttribute("href")).toBe(href);
    await waitFor(() => {
      expect(loadNotePreview).toHaveBeenCalledWith({ noteId });
    });
  });
});
