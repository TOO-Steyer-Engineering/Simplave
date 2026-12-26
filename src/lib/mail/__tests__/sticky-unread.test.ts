import { describe, expect, it } from "vitest";

import { mergeStickyUnreadList } from "../sticky-unread";

type Row = { id: string; is_read: boolean; subject: string };

const a: Row = { id: "a", is_read: false, subject: "A" };
const b: Row = { id: "b", is_read: false, subject: "B" };

describe("mergeStickyUnreadList", () => {
  it("laesst die geoeffnete Mail in der Ungelesen-Liste, auch wenn sie gelesen ist", () => {
    const sticky = { ...a, is_read: true };
    const out = mergeStickyUnreadList([b], sticky, "a", true);
    expect(out.map((row) => row.id)).toEqual(["a", "b"]);
    expect(out[0]?.is_read).toBe(true);
  });

  it("nimmt die Sticky-Mail raus sobald eine andere ausgewaehlt ist", () => {
    const sticky = { ...a, is_read: true };
    expect(mergeStickyUnreadList([b], sticky, "b", true).map((row) => row.id)).toEqual(["b"]);
  });

  it("aendert die Liste nicht ohne Ungelesen-Filter", () => {
    const sticky = { ...a, is_read: true };
    expect(mergeStickyUnreadList([b], sticky, "a", false).map((row) => row.id)).toEqual(["b"]);
  });
});
