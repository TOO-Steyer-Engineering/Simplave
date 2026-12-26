import { describe, expect, it } from "vitest";
import {
  collectionFileHref,
  collectionFileLabel,
  decodeCollectionFileItemId,
  encodeCollectionFileItemId,
} from "@/lib/work-collections/file-item-id";

describe("collection file item id", () => {
  it("kodiert driveId und Pfad rundtrip-sicher", () => {
    const encoded = encodeCollectionFileItemId({ driveId: "personal$1", path: "Projekte/Plan.pdf" });
    expect(decodeCollectionFileItemId(encoded)).toEqual({
      driveId: "personal$1",
      path: "Projekte/Plan.pdf",
    });
  });

  it("lehnt unlesbare Werte ab", () => {
    expect(decodeCollectionFileItemId("not-json")).toBeNull();
    expect(decodeCollectionFileItemId("{}")).toBeNull();
  });

  it("baut Dateiablage-Deep-Link und Dateiname", () => {
    expect(collectionFileHref({ driveId: "personal$1", path: "A/B.pdf" })).toBe(
      "/dashboard/files?driveId=personal%241&path=A%2FB.pdf",
    );
    expect(collectionFileLabel("Projekte/Plan.pdf")).toBe("Plan.pdf");
  });
});
