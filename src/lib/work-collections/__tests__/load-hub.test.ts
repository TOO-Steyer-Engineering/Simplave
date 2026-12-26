import { describe, expect, it } from "vitest";
import { hrefForItem } from "@/lib/work-collections/load-hub";

const noteId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const folderId = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const taskId = "cccccccc-cccc-cccc-cccc-cccccccccccc";
const docId = "dddddddd-dddd-dddd-dddd-dddddddddddd";

describe("hrefForItem", () => {
  it("zeigt Notiz-Deep-Link", () => {
    expect(hrefForItem("note", noteId)).toBe(`/dashboard/notes?note=${noteId}`);
  });

  it("zeigt Ordner-Deep-Link", () => {
    expect(hrefForItem("note_folder", folderId)).toBe(`/dashboard/notes?folder=${folderId}`);
  });

  it("zeigt Aufgaben-Deep-Link", () => {
    expect(hrefForItem("task", taskId)).toBe(`/dashboard/tasks?task=${taskId}`);
  });

  it("zeigt Dokumentenplattform-Link", () => {
    expect(hrefForItem("project_document", docId)).toBe(`/dashboard/documents/${docId}`);
  });

  it("zeigt Mail-Deep-Link", () => {
    expect(hrefForItem("mail_message", "msg-1")).toBe("/dashboard/mail?message=msg-1");
  });

  it("zeigt Kalender-Deep-Link", () => {
    expect(hrefForItem("calendar_event", "evt-1")).toBe("/dashboard/mail/calendar?event=evt-1");
  });

  it("zeigt Dateiablage-Deep-Link aus kodierter Kennung", () => {
    const itemId = JSON.stringify({ d: "personal$1", p: "Plan.pdf" });
    expect(hrefForItem("file", itemId)).toBe(
      "/dashboard/files?driveId=personal%241&path=Plan.pdf",
    );
  });
});
