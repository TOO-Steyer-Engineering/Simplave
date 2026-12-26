import { describe, expect, it } from "vitest";
import {
  isNoteLinkEntityType,
  NOTE_LINK_ENTITY_TYPES,
  NOTE_LINK_ENTITY_TYPES_SELECT_ORDER,
  noteLinkHref,
} from "@/lib/notes/note-link-types";

describe("note-link-types", () => {
  it("enthält mail_message und die Dokument-Typen", () => {
    expect(NOTE_LINK_ENTITY_TYPES).toContain("mail_message");
    expect(NOTE_LINK_ENTITY_TYPES).toContain("project");
    expect(NOTE_LINK_ENTITY_TYPES).toContain("offer");
    expect(NOTE_LINK_ENTITY_TYPES).toContain("site_log");
  });

  it("isNoteLinkEntityType erkennt bekannte Typen", () => {
    expect(isNoteLinkEntityType("project")).toBe(true);
    expect(isNoteLinkEntityType("mail_message")).toBe(true);
    expect(isNoteLinkEntityType("nope")).toBe(false);
  });

  it("noteLinkHref baut Mail-Deep-Link", () => {
    expect(noteLinkHref("mail_message", "abc")).toBe("/dashboard/mail?message=abc");
  });

  it("noteLinkHref oeffnet das Bautagebuch des Projekts", () => {
    expect(noteLinkHref("site_log", "11111111-1111-1111-1111-111111111111")).toBe(
      "/dashboard/projects/site-logs?project=11111111-1111-1111-1111-111111111111",
    );
  });

  it("enthält task", () => {
    expect(NOTE_LINK_ENTITY_TYPES).toContain("task");
    expect(isNoteLinkEntityType("task")).toBe(true);
  });

  it("noteLinkHref oeffnet die Aufgabe", () => {
    expect(noteLinkHref("task", "11111111-1111-1111-1111-111111111111")).toBe(
      "/dashboard/tasks?task=11111111-1111-1111-1111-111111111111",
    );
  });

  it("enthält work_collection", () => {
    expect(NOTE_LINK_ENTITY_TYPES).toContain("work_collection");
    expect(isNoteLinkEntityType("work_collection")).toBe(true);
    expect(noteLinkHref("work_collection", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")).toBe(
      "/dashboard/collections/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    );
  });

  it("blendet work_collection im Dropdown aus", () => {
    expect(NOTE_LINK_ENTITY_TYPES_SELECT_ORDER).not.toContain("work_collection");
    expect(NOTE_LINK_ENTITY_TYPES_SELECT_ORDER.length).toBeGreaterThan(0);
  });
});
