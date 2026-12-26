/** @vitest-environment node */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const chatDir = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(name: string) {
  return readFileSync(join(chatDir, name), "utf8");
}

describe("ChatMessageReactions", () => {
  it("öffnet Reaktionen über ein Smile-Icon neben der Bubble statt Hover-Picker darunter", () => {
    const source = read("ChatMessageReactions.tsx");
    expect(source).toContain("CHAT_REACTION_QUICK_EMOJIS");
    expect(source).toContain("CHAT_REACTION_MORE_EMOJIS");
    expect(source).toContain("Smile");
    expect(source).toContain("internal-chat-react-trigger");
    expect(source).toContain("group-hover/message");
    expect(source).toContain("group-data-[align=end]/bubble:right-full");
    expect(source).toContain("group-data-[align=start]/bubble:left-full");
    expect(source).not.toContain("top-full right-0");
    expect(source).not.toContain("group-hover/bubble:opacity-100");
    expect(source).toContain("Popover");
    expect(source).toContain("BubbleReactions");
  });

  it("legt die Emoji-Leiste waagerecht als flex-row, nicht als Spalte nach unten", () => {
    const source = read("ChatMessageReactions.tsx");
    expect(source).toContain("flex-row");
    expect(source).toContain('side="top"');
    expect(source).toMatch(/REACTION_PICKER_CLASS[\s\S]*flex-row/);
  });
});
