/** @vitest-environment jsdom */

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { searchNotesForLink } from "@/app/(main)/dashboard/notes/actions";
import { EntityNotesPanel } from "../EntityNotesPanel";

vi.mock("@/app/(main)/dashboard/notes/actions", () => ({
  listEntityLinkedItems: vi.fn(async () => ({
    ok: true,
    folders: [{ id: "f1", name: "Projektakte" }],
    einzelnotizen: [{ id: "n1", title: "Kickoff", folderId: "f2" }],
    canWrite: true,
  })),
  searchFoldersForLink: vi.fn(async () => ({ ok: true, items: [{ id: "f9", name: "Archiv" }] })),
  searchNotesForLink: vi.fn(async () => ({ ok: true, items: [{ id: "n9", title: "Protokoll" }] })),
  createFolderLink: vi.fn(),
  createNoteLink: vi.fn(),
  createNoteAndLink: vi.fn(),
}));

describe("EntityNotesPanel", () => {
  it("zeigt Notizen als Button und filtert Einzelnotizen nach Ordner", async () => {
    await act(async () => {
      render(
        <I18nProvider locale="de" messages={de}>
          <EntityNotesPanel entityType="mail_message" entityId="11111111-1111-4111-8111-111111111111" />
        </I18nProvider>,
      );
      await Promise.resolve();
    });

    expect(screen.getByRole("link", { name: /Projektakte/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Kickoff/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: `+ ${de.notes.links.add}` })).toBeNull();

    const addNotes = screen.getByRole("button", { name: `+ ${de.notes.links.panelTitle}` });
    expect(addNotes.className).toContain("h-8");
    fireEvent.click(addNotes);

    expect(screen.getByRole("option", { name: de.notes.links.foldersHeading })).toBeTruthy();
    expect(screen.getByRole("option", { name: de.notes.links.einzelHeading })).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: de.notes.links.foldersHeading })).toBeNull();

    fireEvent.change(screen.getByRole("combobox", { name: de.notes.links.type }), {
      target: { value: "note" },
    });

    const folderSelect = await screen.findByRole("combobox", { name: de.notes.links.foldersHeading });
    expect(screen.getByRole("option", { name: de.notes.links.allFolders })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Archiv" })).toBeTruthy();
    fireEvent.change(folderSelect, { target: { value: "f9" } });

    await waitFor(() => {
      expect(searchNotesForLink).toHaveBeenCalledWith(expect.objectContaining({ folderId: "f9" }));
    });
    expect(screen.getByRole("searchbox", { name: de.notes.links.searchPlaceholder })).toBeTruthy();
    expect(screen.getByRole("button", { name: de.notes.links.createAndLink })).toBeTruthy();
  });

  it("blendet + Notizen aus, wenn createViaShell gesetzt ist", async () => {
    await act(async () => {
      render(
        <I18nProvider locale="de" messages={de}>
          <EntityNotesPanel
            createViaShell
            entityType="project"
            entityId="11111111-1111-4111-8111-111111111111"
          />
        </I18nProvider>,
      );
      await Promise.resolve();
    });

    expect(screen.queryByRole("button", { name: `+ ${de.notes.links.panelTitle}` })).toBeNull();
    expect(screen.queryByRole("link", { name: /Projektakte/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Kickoff/ })).toBeNull();
  });

  it("blendet + Notizen für Mitarbeiter mit createViaShell aus", async () => {
    await act(async () => {
      render(
        <I18nProvider locale="de" messages={de}>
          <EntityNotesPanel
            createViaShell
            canWrite
            entityType="employee"
            entityId="11111111-1111-4111-8111-111111111111"
          />
        </I18nProvider>,
      );
      await Promise.resolve();
    });

    expect(screen.queryByRole("button", { name: `+ ${de.notes.links.panelTitle}` })).toBeNull();
    expect(screen.queryByRole("link", { name: /Projektakte/ })).toBeNull();
  });
});
