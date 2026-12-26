import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "InternalChatPanel.tsx"), "utf8");

describe("InternalChatPanel Atlas shell", () => {
  it("verwendet floating Panel wie Atlas statt Sheet", () => {
    expect(source).toContain("createPortal");
    expect(source).toContain("rounded-3xl");
    expect(source).toContain("useDraggablePanel");
    expect(source).toContain("useResizablePanel");
    expect(source).not.toContain('from "@/components/ui/sheet"');
    expect(source).not.toContain("SheetContent");
    expect(source).toMatch(/expanded && !isMobile/);
  });

  it("klemmt Compact-Größe nicht unter 565×370", () => {
    expect(source).toContain("INTERNAL_CHAT_PANEL_MIN_WIDTH_PX");
    expect(source).toContain("INTERNAL_CHAT_PANEL_MIN_HEIGHT_PX");
    expect(source).toContain("INTERNAL_CHAT_PANEL_MIN_SIZE");
    expect(source).toContain("minSize: INTERNAL_CHAT_PANEL_MIN_SIZE");
    expect(source).toContain("minWidth: INTERNAL_CHAT_PANEL_MIN_WIDTH_PX");
    expect(source).toContain("minHeight: INTERNAL_CHAT_PANEL_MIN_HEIGHT_PX");
  });

  it("hat Neu-DM/Gruppe, Pin, Leave, Expand und Close im Header", () => {
    expect(source).toContain("leaveChatRoomAction");
    expect(source).toContain("AlertDialog");
    expect(source).toMatch(/PinOff|Pin/);
    expect(source).toMatch(/Maximize2|Minimize2/);
    expect(source).toContain("<MessageSquarePlus");
    expect(source).toContain("<Users");
    const headerActions = source.match(/const headerActions = \([\s\S]*?\n  \);/)?.[0] ?? "";
    expect(headerActions).toContain("ChatSurfaceIconButton");
    expect(headerActions).toContain("dashboard.internalChat.newDm");
    expect(headerActions).toContain("dashboard.internalChat.newGroup");
    expect(headerActions).toContain("{!isMobile ? (");
    expect(source).not.toMatch(
      /flex shrink-0 items-center gap-1 border-b p-2[\s\S]*?dashboard\.internalChat\.newDm/,
    );
  });

  it("versteckt den Vergrößern-Button auf Mobile", () => {
    expect(source).toMatch(/\{\!isMobile \? \(\s*<ChatSurfaceIconButton[\s\S]*?Maximize2/);
  });

  it("nutzt ChatMessageReactions statt Inline-Reaktionslogik", () => {
    expect(source).toContain("ChatMessageReactions");
    expect(source).not.toContain("BubbleReactions");
    expect(source).not.toMatch(/variant=\{reaction\.mine \? "secondary"/);
  });

  it("setzt Reaktionen unten rechts an die Bubble, nicht in den Content", () => {
    expect(source).not.toContain('<BubbleContent className="relative">');
    expect(source).toMatch(
      /<BubbleContent>[\s\S]*?<\/BubbleContent>\s*<ChatMessageReactions/,
    );
    expect(source).not.toContain("BubbleReactions");
  });

  it("lässt unten Platz im Thread, ohne Hover-Picker unter der Bubble", () => {
    expect(source).toContain('MessageScrollerContent className="gap-6 px-4 pt-4 pb-16"');
    expect(source).not.toContain("top-full right-0");
  });
});
