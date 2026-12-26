import { describe, expect, it } from "vitest";

import { FilesPathError } from "../ocis-paths";
import {
  destinationPathForMove,
  entryNameOf,
  parseEntryPatchMode,
} from "../entry-patch";

describe("parseEntryPatchMode", () => {
  it("liest Umbenennen", () => {
    expect(parseEntryPatchMode({ newName: "Neu.pdf" })).toEqual({
      kind: "rename",
      name: "Neu.pdf",
    });
  });

  it("liest Verschieben inklusive Wurzel-Ordner", () => {
    expect(parseEntryPatchMode({ targetFolder: "" })).toEqual({
      kind: "move",
      targetFolder: "",
    });
    expect(parseEntryPatchMode({ targetFolder: "Mail" })).toEqual({
      kind: "move",
      targetFolder: "Mail",
    });
  });

  it("weist beide Felder und keines von beiden ab", () => {
    expect(() => parseEntryPatchMode({ newName: "A", targetFolder: "Mail" })).toThrow(
      FilesPathError,
    );
    expect(() => parseEntryPatchMode({})).toThrow(FilesPathError);
    try {
      parseEntryPatchMode({});
    } catch (error) {
      expect(error).toMatchObject({ code: "invalid_path" });
    }
  });
});

describe("destinationPathForMove", () => {
  it("hängt den bisherigen Namen an den Zielordner", () => {
    expect(entryNameOf("Projekte/plan.pdf")).toBe("plan.pdf");
    expect(destinationPathForMove("Projekte/plan.pdf", "Mail")).toBe("Mail/plan.pdf");
    expect(destinationPathForMove("plan.pdf", "")).toBe("plan.pdf");
  });
});
