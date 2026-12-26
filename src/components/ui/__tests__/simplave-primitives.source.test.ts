import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Simplave primitives", () => {
  it("gives cards/inputs/dialogs the same 5px radius as buttons and hub tiles", () => {
    const card = readFileSync(new URL("../card.tsx", import.meta.url), "utf8");
    const button =
      readFileSync(new URL("../button.tsx", import.meta.url), "utf8") +
      readFileSync(new URL("../button-classes.ts", import.meta.url), "utf8");
    const input = readFileSync(new URL("../input.tsx", import.meta.url), "utf8");
    const dialog = readFileSync(new URL("../dialog.tsx", import.meta.url), "utf8");
    const badge = readFileSync(new URL("../badge.tsx", import.meta.url), "utf8");
    const nativeSelect = readFileSync(new URL("../native-select.tsx", import.meta.url), "utf8");
    const select = readFileSync(new URL("../select.tsx", import.meta.url), "utf8");
    const datePicker = readFileSync(new URL("../date-picker.tsx", import.meta.url), "utf8");
    const auth = readFileSync(new URL("../../auth/auth-flow-styles.ts", import.meta.url), "utf8");
    expect(card).toContain("rounded-[5px]");
    expect(card).not.toContain("rounded-xl");
    const buttonGroup = readFileSync(new URL("../button-group.tsx", import.meta.url), "utf8");
    expect(button).toContain("rounded-[5px]");
    expect(button).toContain("in-data-[slot=button-group]:rounded-none");
    expect(button).toContain("in-data-[slot=button-group]:first:rounded-l-[5px]!");
    expect(button).toContain("in-data-[slot=button-group]:last:rounded-r-[5px]!");
    expect(buttonGroup).toContain("[&>[data-slot]:first-child]:rounded-l-[5px]!");
    expect(buttonGroup).toContain("[&>[data-slot]:last-child]:rounded-r-[5px]!");
    expect(button).toContain("outline-[var(--theme-brand-primary)]");
    expect(input).toContain("rounded-[5px]");
    expect(dialog).toContain("rounded-[5px]");
    expect(dialog).toContain("!rounded-none");
    expect(badge).toContain("rounded-[5px]");
    expect(nativeSelect).toContain("rounded-[5px]");
    expect(select).toContain("rounded-[5px]");
    expect(select).not.toContain("rounded-lg");
    expect(datePicker).toContain("rounded-[5px]");
    expect(datePicker).not.toContain("rounded-lg");
    expect(auth).toContain("rounded-[5px]");
    expect(auth).not.toContain("rounded-lg");
  });

  it("soft-rounds Atlas/Chat chrome icons and aligns the composer with 5px radius", () => {
    const chat = readFileSync(new URL("../../chat/ChatSurface.tsx", import.meta.url), "utf8");
    const message = readFileSync(new URL("../message.tsx", import.meta.url), "utf8");
    const bubble = readFileSync(new URL("../bubble.tsx", import.meta.url), "utf8");
    const avatar = readFileSync(new URL("../../chat/ChatMessageAvatar.tsx", import.meta.url), "utf8");
    const atlas = readFileSync(new URL("../../ai/AiChatWidget.tsx", import.meta.url), "utf8");
    const shortcuts = readFileSync(new URL("../../ai/AtlasShortcutBar.tsx", import.meta.url), "utf8");
    const internal = readFileSync(new URL("../../chat/InternalChatPanel.tsx", import.meta.url), "utf8");
    expect(chat).toContain('cn("size-8 shrink-0 rounded-[5px]"');
    expect(chat).toContain("CHAT_COMPOSER_PILL_CLASS");
    const pill = readFileSync(new URL("../../../lib/ui/chat-composer-pill.ts", import.meta.url), "utf8");
    expect(pill).toContain("rounded-[5px]");
    expect(pill).toContain("dark:bg-transparent");
    expect(chat).not.toContain("rounded-full");
    expect(chat).toContain('type="submit"');
    expect(message).toContain("rounded-[5px] bg-muted");
    expect(message).not.toContain("rounded-full bg-muted");
    expect(bubble).toContain("rounded-[5px]");
    expect(bubble).toContain("bg-transparent");
    expect(bubble).not.toContain("ring-3 ring-card");
    expect(bubble).not.toContain("rounded-full bg-muted");
    expect(avatar).toContain("rounded-[5px] after:rounded-[5px]");
    expect(shortcuts).toContain("ChatSurfaceIconButton");
    expect(shortcuts).not.toContain("rounded-full");
    expect(atlas).not.toMatch(/<Mic[\s\S]{0,400}rounded-full|rounded-full[\s\S]{0,400}<Mic/);
    expect(internal).not.toMatch(
      /internal-chat-call[\s\S]{0,250}rounded-full|rounded-full[\s\S]{0,250}internal-chat-call/,
    );
    expect(atlas).not.toContain('className="size-8 rounded-full"');
    expect(internal).not.toContain('className="size-8 rounded-full"');
  });

  it("setzt Chat-Reaktionen unten rechts an den Bubble-Inhalt", () => {
    const bubble = readFileSync(new URL("../bubble.tsx", import.meta.url), "utf8");
    expect(bubble).toContain('"content-end": "bottom-0 right-1 translate-y-1/2"');
    expect(bubble).toMatch(/bubbleReactionsVariants[\s\S]*w-max max-w-none/);
  });
});
