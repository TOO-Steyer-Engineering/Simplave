import { describe, expect, it } from "vitest";

import {
  FILES_ENTRY_DRAG_MIME,
  isInvalidInternalMove,
  parseFilesEntryDrag,
  serializeFilesEntryDrag,
} from "../files-entry-drag";

describe("files-entry-drag", () => {
  it("rundet Payload", () => {
    const raw = serializeFilesEntryDrag({ path: "Mail/a.pdf", isFolder: false });
    expect(parseFilesEntryDrag(raw)).toEqual({ path: "Mail/a.pdf", isFolder: false });
    expect(FILES_ENTRY_DRAG_MIME).toBe("application/x-easyerp-files-entry");
  });

  it("lehnt Selbst und Nachfahren als Zielordner ab", () => {
    expect(isInvalidInternalMove("Mail", "Mail")).toBe(true);
    expect(isInvalidInternalMove("Mail", "Mail/Unter")).toBe(true);
    expect(isInvalidInternalMove("Mail", "Fotos")).toBe(false);
    expect(isInvalidInternalMove("plan.pdf", "Mail")).toBe(false);
  });

  it("weist kaputtes JSON ab", () => {
    expect(parseFilesEntryDrag("")).toBeNull();
    expect(parseFilesEntryDrag("{")).toBeNull();
  });
});
