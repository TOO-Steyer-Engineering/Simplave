import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("ChatSurface", () => {
  it("liefert Header, Empty und floating Composer fuer einheitliches Chat-Karten-Chrome", () => {
    const source = readFileSync(join(root, "ChatSurface.tsx"), "utf8");
    expect(source).toContain("ChatSurfaceHeader");
    expect(source).toContain("ChatSurfaceEmpty");
    expect(source).toContain("ChatSurfaceComposer");
    expect(source).toContain("CHAT_COMPOSER_PILL_CLASS");
    expect(source).toContain("items-center");
    expect(source).toContain("px-3 pb-2 pt-[calc(var(--mobile-chrome-top)+0.5rem)]");
    expect(source).toContain("ArrowUp");
    expect(source).toContain("MessageSquareDashed");
    expect(source).toContain("usePhoneKeyboardBottomInset");
    expect(source).toContain("translateY");
  });
});
