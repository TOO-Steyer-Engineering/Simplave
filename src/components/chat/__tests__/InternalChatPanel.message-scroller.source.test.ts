import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "InternalChatPanel.tsx"), "utf8");

describe("InternalChatPanel MessageScroller", () => {
  it("öffnet Threads am last-anchor mit previous-item Peek", () => {
    expect(source).toContain('defaultScrollPosition="last-anchor"');
    expect(source).toContain("scrollPreviousItemPeek={64}");
    expect(source).toContain("autoScroll");
    expect(source).toContain("MessageScrollerButton");
    expect(source).not.toContain('defaultScrollPosition="end"');
  });

  it("nutzt shadcn Message + Bubble + Avatar und ChatSurface-Chrome", () => {
    expect(source).toContain('from "@/components/ui/message"');
    expect(source).toContain('from "@/components/ui/bubble"');
    expect(source).toContain('from "@/components/chat/ChatMessageAvatar"');
    expect(source).toContain('from "@/components/chat/ChatSurface"');
    expect(source).toContain("<MessageAvatar>");
    expect(source).toContain("ChatSurfaceHeader");
    expect(source).toContain("ChatSurfaceEmpty");
    expect(source).toContain("ChatSurfaceComposer");
    expect(source).toContain("ChatUserMessageAvatar");
    expect(source).toContain("ChatRoomListAvatar");
    expect(source).toContain("<Bubble");
    expect(source).toContain("gap-6");
  });
});
