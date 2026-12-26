import { describe, expect, it } from "vitest";

import { resolveChatContextSections } from "@/lib/ai/chat-context-sections";

describe("resolveChatContextSections (re-export)", () => {
  it("delegiert an atlas-domains", () => {
    expect(resolveChatContextSections("offene Angebote")).toMatchObject({ offers: true });
  });
});
