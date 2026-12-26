import { describe, expect, it } from "vitest";

import { designbookFrameUrl, designbookSessionUrl } from "@/lib/notes/designbook-url";

describe("designbookFrameUrl", () => {
  it("akzeptiert http und https", () => {
    expect(designbookFrameUrl(" https://designbook.example.test/ ")).toBe(
      "https://designbook.example.test/",
    );
    expect(designbookFrameUrl("http://127.0.0.1:9001")).toBe("http://127.0.0.1:9001/");
  });

  it("zeigt auf die Sitzungsübergabe", () => {
    expect(designbookSessionUrl("https://designbook.example.test/path?q=1")).toBe(
      "https://designbook.example.test/easyerp-session",
    );
    expect(designbookSessionUrl("javascript:alert(1)")).toBeNull();
  });

  it("verwirft leere und ungültige Adressen", () => {
    expect(designbookFrameUrl("")).toBeNull();
    expect(designbookFrameUrl("   ")).toBeNull();
    expect(designbookFrameUrl("javascript:alert(1)")).toBeNull();
    expect(designbookFrameUrl("not a url")).toBeNull();
  });
});
