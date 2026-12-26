/** @vitest-environment jsdom */

import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => true,
}));

vi.mock("@/app/(main)/dashboard/notes/actions", () => ({
  listNoteLinks: vi.fn(async () => ({ ok: true, items: [] })),
  deleteNoteLink: vi.fn(),
}));

vi.mock("@/components/notes/NoteLinkDialog", () => ({
  NoteLinkDialog: () => null,
}));

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { NoteLinksBar } from "../NoteLinksBar";

describe("NoteLinksBar mobile", () => {
  it("zeigt Verknüpfen inline in der Leiste statt im Phone-Dock", async () => {
    await act(async () => {
      render(
        <I18nProvider locale="de" messages={de}>
          <NoteLinksBar noteId="note-1" canWrite />
        </I18nProvider>,
      );
      await Promise.resolve();
    });

    expect(screen.getByRole("button", { name: de.notes.links.add })).toBeTruthy();
    expect(screen.queryByText(de.notes.links.title)).toBeNull();
  });

  it("blendet Verknüpfen aus, wenn showHeaderAction false ist", async () => {
    await act(async () => {
      render(
        <I18nProvider locale="de" messages={de}>
          <NoteLinksBar noteId="note-1" canWrite showHeaderAction={false} />
        </I18nProvider>,
      );
      await Promise.resolve();
    });

    expect(screen.queryByRole("button", { name: de.notes.links.add })).toBeNull();
  });
});
