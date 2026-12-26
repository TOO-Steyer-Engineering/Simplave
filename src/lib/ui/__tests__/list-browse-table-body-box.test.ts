import { describe, expect, it } from "vitest";
import { computeBrowseTableBodyBox } from "@/lib/ui/list-browse-table-body-box";

describe("computeBrowseTableBodyBox", () => {
  it("keeps short tables auto-height without a vertical scrollbar", () => {
    expect(
      computeBrowseTableBodyBox({
        slotHeight: 600,
        headerHeight: 40,
        bodyContentHeight: 33,
        fillAvailable: false,
      }),
    ).toEqual({ height: "auto", maxHeight: 560, overflowY: "hidden" });
  });

  it("scrolls vertically only when body content exceeds the remaining slot", () => {
    expect(
      computeBrowseTableBodyBox({
        slotHeight: 200,
        headerHeight: 40,
        bodyContentHeight: 400,
        fillAvailable: false,
      }),
    ).toEqual({ height: 160, maxHeight: 160, overflowY: "auto" });
  });

  it("fills the slot when fillAvailable is set", () => {
    expect(
      computeBrowseTableBodyBox({
        slotHeight: 400,
        headerHeight: 40,
        bodyContentHeight: 20,
        fillAvailable: true,
      }),
    ).toEqual({ height: 360, maxHeight: 360, overflowY: "auto" });
  });

  it("does not lock height when the slot has no measured size yet", () => {
    expect(
      computeBrowseTableBodyBox({
        slotHeight: 0,
        headerHeight: 40,
        bodyContentHeight: 80,
        fillAvailable: false,
      }),
    ).toEqual({ height: "auto", maxHeight: 0, overflowY: "hidden" });
  });
});
