import { describe, expect, it } from "vitest";
import { encodeCollectionFileItemId } from "@/lib/work-collections/file-item-id";
import type { HubItem } from "@/lib/work-collections/hub-grouping";
import { hubFilePreviewTarget, hubItemOpensPreview } from "@/lib/work-collections/hub-preview";

function item(partial: Partial<HubItem> & Pick<HubItem, "itemType">): HubItem {
  return {
    id: "row-1",
    itemId: "id-1",
    label: "Eintrag",
    href: "/dashboard",
    ...partial,
  };
}

describe("hubItemOpensPreview", () => {
  it("oeffnet Modal fuer Notiz und vorschaubare Datei", () => {
    const fileId = encodeCollectionFileItemId({
      driveId: "personal$1",
      path: "Testordner/SharePoint_Banner.png",
    });
    expect(hubItemOpensPreview(item({ itemType: "note", itemId: "note-1" }))).toBe(true);
    expect(
      hubItemOpensPreview(
        item({ itemType: "file", itemId: fileId, label: "SharePoint_Banner.png" }),
      ),
    ).toBe(true);
  });

  it("laesst Ordner, Mail, Kalender, Dokument und ZIP als Link", () => {
    const zipId = encodeCollectionFileItemId({ driveId: "personal$1", path: "a.zip" });
    expect(hubItemOpensPreview(item({ itemType: "note_folder" }))).toBe(false);
    expect(hubItemOpensPreview(item({ itemType: "mail_message" }))).toBe(false);
    expect(hubItemOpensPreview(item({ itemType: "calendar_event" }))).toBe(false);
    expect(hubItemOpensPreview(item({ itemType: "project_document" }))).toBe(false);
    expect(hubItemOpensPreview(item({ itemType: "file", itemId: zipId, label: "a.zip" }))).toBe(
      false,
    );
  });
});

describe("hubFilePreviewTarget", () => {
  it("baut Same-Origin-Vorschau und Download aus driveId und Pfad", () => {
    const itemId = encodeCollectionFileItemId({
      driveId: "personal$1",
      path: "Testordner/SharePoint_Banner.png",
    });
    expect(
      hubFilePreviewTarget(
        item({
          itemType: "file",
          itemId,
          label: "SharePoint_Banner.png",
          href: "/dashboard/files?driveId=personal%241",
        }),
      ),
    ).toEqual({
      fileName: "SharePoint_Banner.png",
      previewHref:
        "/api/files/download?driveId=personal%241&path=Testordner%2FSharePoint_Banner.png&inline=1",
      downloadHref:
        "/api/files/download?driveId=personal%241&path=Testordner%2FSharePoint_Banner.png",
      openPageHref: "/dashboard/files?driveId=personal%241",
    });
  });
});
