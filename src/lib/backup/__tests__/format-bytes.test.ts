import { describe, expect, it } from "vitest";

import { formatBytes } from "@/lib/backup/format-bytes";

describe("formatBytes", () => {
  it("stellt Bytes dar", () => {
    expect(formatBytes(512)).toBe("512.0 B");
  });

  it("steigt in die nächste Einheit auf", () => {
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(1024 * 1024 * 5)).toBe("5.0 MB");
    expect(formatBytes(1024 ** 4)).toBe("1.0 TB");
  });

  it("deckelt bei der größten Einheit", () => {
    expect(formatBytes(1024 ** 5)).toBe("1024.0 TB");
  });

  it("stellt fehlende Werte als Gedankenstrich dar", () => {
    expect(formatBytes(null)).toBe("—");
    expect(formatBytes(undefined)).toBe("—");
    expect(formatBytes(Number.NaN)).toBe("—");
  });
});
