import { describe, expect, it } from "vitest";
import { inferPageSetupFromTwips, pageSizeMm, pageSizeTwips, DEFAULT_PAGE_SETUP } from "../page-setup";

describe("page setup", () => {
  it("ist standardmäßig A4 Hochformat", () => {
    expect(DEFAULT_PAGE_SETUP).toEqual({ size: "a4", orientation: "portrait", margin: "normal" });
    expect(pageSizeMm(DEFAULT_PAGE_SETUP)).toEqual({ w: 210, h: 297 });
    expect(pageSizeTwips(DEFAULT_PAGE_SETUP)).toMatchObject({ w: 11906, h: 16838 });
  });

  it("tauscht Maße im Querformat", () => {
    expect(pageSizeMm({ size: "a4", orientation: "landscape", margin: "normal" })).toEqual({
      w: 297,
      h: 210,
    });
  });

  it("erkennt A4-Querformat aus Twips", () => {
    expect(inferPageSetupFromTwips(16838, 11906)).toMatchObject({
      size: "a4",
      orientation: "landscape",
    });
  });
});
