import { describe, expect, it } from "vitest";

import {
  mapGraphAttachmentItems,
  mergeNormalizedAttachments,
} from "./graph-attachments.js";

describe("mapGraphAttachmentItems", () => {
  it("nimmt fileAttachment mit contentBytes, ignoriert reference und item", () => {
    const mapped = mapGraphAttachmentItems([
      {
        "@odata.type": "#microsoft.graph.fileAttachment",
        name: "a.xlsx",
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        size: 3,
        contentBytes: Buffer.from("abc").toString("base64"),
        isInline: false,
        contentId: null,
      },
      { "@odata.type": "#microsoft.graph.referenceAttachment", name: "cloud.xlsx" },
      { "@odata.type": "#microsoft.graph.itemAttachment", name: "nested.msg" },
    ]);
    expect(mapped).toHaveLength(1);
    expect(mapped[0].filename).toBe("a.xlsx");
    expect(mapped[0].content.equals(Buffer.from("abc"))).toBe(true);
  });
});

describe("mergeNormalizedAttachments", () => {
  it("dedupliziert per contentId und Dateiname+Größe", () => {
    const mime = [
      {
        filename: "a.xlsx",
        contentType: "application/octet-stream",
        sizeBytes: 3,
        contentId: "cid-a",
        isInline: false,
        content: Buffer.from("abc"),
      },
    ];
    const graph = [
      {
        filename: "a.xlsx",
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        sizeBytes: 3,
        contentId: "cid-a",
        isInline: false,
        content: Buffer.from("abc"),
      },
      {
        filename: "b.pdf",
        contentType: "application/pdf",
        sizeBytes: 4,
        contentId: null,
        isInline: false,
        content: Buffer.from("pdf!"),
      },
    ];
    const merged = mergeNormalizedAttachments(mime, graph);
    expect(merged.map((a) => a.filename).sort()).toEqual(["a.xlsx", "b.pdf"]);
  });
});
