/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import {
  collectionFileHref,
  encodeCollectionFileItemId,
} from "@/lib/work-collections/file-item-id";
import { WorkCollectionHub } from "../WorkCollectionHub";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn(), setQueryData: vi.fn() }),
}));

vi.mock("@/lib/query/query-scope", () => ({
  useQueryScope: () => ({ userId: "u1", tenantId: "t1" }),
}));

vi.mock("@/app/(main)/dashboard/collections/actions", () => ({
  linkCreatedTaskToCollection: vi.fn(),
  removeCollectionLink: vi.fn(),
}));

vi.mock("@/components/work-collections/CollectionLinkPicker", () => ({
  CollectionLinkPicker: () => null,
  CollectionProjectPicker: () => null,
}));

vi.mock("@/components/work-collections/CollectionMembersPanel", () => ({
  CollectionMembersPanel: () => null,
}));

vi.mock("@/components/shell/ShellPageTitle", () => ({
  ShellPageTitle: () => null,
}));

vi.mock("@/app/(main)/dashboard/notes/actions", () => ({
  loadNotePreview: vi.fn(async () => ({
    ok: true,
    note: {
      id: "4686c2f1-e318-4e0c-b3bc-f23a5c749959",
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
    canWrite: false,
  })),
}));

vi.mock("@/components/notes/NoteEditor", () => ({
  NoteEditor: ({ initialTitle }: { initialTitle: string }) => (
    <div data-testid="note-editor">{initialTitle}</div>
  ),
}));

const noteId = "4686c2f1-e318-4e0c-b3bc-f23a5c749959";
const fileRef = {
  driveId: "a8afa3a0-daa0-4668-8175-0c421ce88a15$612ab358-575e-493f-ad0b-5e57d920c880",
  path: "Testordner/SharePoint_Banner.png",
};

describe("WorkCollectionHub preview", () => {
  it("oeffnet Notiz und Datei als Modal statt zu navigieren", async () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <WorkCollectionHub
          collection={{
            id: "col-1",
            name: "Sammlung",
            description: null,
            createdBy: "u1",
            archivedAt: null,
            projectIds: [],
          }}
          items={[
            {
              id: "row-note",
              itemType: "note",
              itemId: noteId,
              label: "test",
              href: `/dashboard/notes?note=${noteId}`,
            },
            {
              id: "row-file",
              itemType: "file",
              itemId: encodeCollectionFileItemId(fileRef),
              label: "SharePoint_Banner.png",
              href: collectionFileHref(fileRef),
            },
            {
              id: "row-mail",
              itemType: "mail_message",
              itemId: "msg-1",
              label: "Posteingang",
              href: "/dashboard/mail?message=msg-1",
            },
          ]}
          projects={[]}
          members={[]}
          permission="read"
          canCreateTask={false}
        />
      </I18nProvider>,
    );

    expect(screen.queryByRole("link", { name: "test" })).toBeNull();
    expect(screen.getByRole("link", { name: "Posteingang" }).getAttribute("href")).toBe(
      "/dashboard/mail?message=msg-1",
    );

    fireEvent.click(screen.getByRole("button", { name: "test" }));
    expect((await screen.findByTestId("note-editor")).textContent).toBe("test");
    expect(
      screen.getByRole("button", { name: de.notes.links.openNote }).getAttribute("href"),
    ).toBe(`/dashboard/notes?note=${noteId}`);

    fireEvent.click(screen.getAllByRole("button", { name: de.common.close })[0]);

    fireEvent.click(screen.getByRole("button", { name: "SharePoint_Banner.png" }));
    expect(screen.getByRole("dialog", { name: "SharePoint_Banner.png" })).toBeTruthy();
    expect(screen.getByRole("button", { name: de.files.openInFiles }).getAttribute("href")).toBe(
      collectionFileHref(fileRef),
    );
  });

  it("zeigt im Sammlungs-Kopf kein Neue Notiz", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <WorkCollectionHub
          collection={{
            id: "col-1",
            name: "Sammlung",
            description: null,
            createdBy: "u1",
            archivedAt: null,
            projectIds: [],
          }}
          items={[]}
          projects={[]}
          members={[]}
          permission="write"
          canCreateTask={false}
        />
      </I18nProvider>,
    );

    expect(screen.queryByRole("button", { name: de.collections.newNote })).toBeNull();
  });
});
