import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "AiChatWidget.tsx"), "utf8");

describe("AiChatWidget MessageScroller", () => {
  it("nutzt MessageScroller mit autoScroll, last-anchor und Peek statt scrollRef", () => {
    expect(source).toContain('from "@/components/ui/message-scroller"');
    expect(source).toContain("MessageScrollerProvider");
    expect(source).toContain("MessageScrollerItem");
    expect(source).toContain("MessageScrollerButton");
    expect(source).toContain('defaultScrollPosition="last-anchor"');
    expect(source).toContain("scrollPreviousItemPeek={64}");
    expect(source).toContain("autoScroll");
    expect(source).toContain('scrollAnchor={m.role === "user"}');
    expect(source).not.toContain("scrollRef");
    expect(source).not.toMatch(/el\.scrollTop\s*=\s*el\.scrollHeight/);
  });

  it("nutzt ChatSurface-Karten-Chrome (Header, Empty, Composer)", () => {
    expect(source).toContain('from "@/components/chat/ChatSurface"');
    expect(source).toContain("ChatSurfaceHeader");
    expect(source).toContain("ChatSurfaceEmpty");
    expect(source).toContain("ChatSurfaceComposer");
    expect(source).toContain("rounded-3xl");
    expect(source).toMatch(/expanded && !isMobile/);
  });

  it("klemmt Compact-Größe nicht unter 410×548", () => {
    expect(source).toContain("AI_CHAT_PANEL_MIN_WIDTH_PX");
    expect(source).toContain("AI_CHAT_PANEL_MIN_HEIGHT_PX");
    expect(source).toContain("minWidth: AI_CHAT_PANEL_MIN_WIDTH_PX");
    expect(source).toContain("minHeight: AI_CHAT_PANEL_MIN_HEIGHT_PX");
  });

  it("versteckt den Vergrößern-Button auf Mobile", () => {
    expect(source).toContain("showExpand={!isMobile}");
    expect(source).toMatch(/showExpand\s*\?/);
  });

  it("rendert Atlas-Nachrichten mit shadcn Message + Bubble (sichtbares 1:1-Design)", () => {
    expect(source).toContain('from "@/components/ui/message"');
    expect(source).toContain('from "@/components/ui/bubble"');
    expect(source).toContain("<Message ");
    expect(source).toContain("<MessageContent>");
    expect(source).toContain("<Bubble");
    expect(source).toContain("<BubbleContent");
    expect(source).toContain('variant={isUser ? "default" : "secondary"}');
    expect(source).not.toMatch(/\[border-bottom-right-radius:4px\]/);
    expect(source).not.toMatch(/vert-tab-active-bg/);
  });
});
