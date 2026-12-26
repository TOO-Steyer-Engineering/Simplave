import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("NotificationBell trigger chrome", () => {
  it("hält die Icon-Glocke auf CloseButton-Maß mit Outline-Rahmen", () => {
    const src = readFileSync(new URL("../NotificationBell.tsx", import.meta.url), "utf8");
    const iconClass = src.match(
      /if \(variant === "icon"\) \{\s*return "([^"]+)"/,
    )?.[1];
    expect(iconClass).toBe("relative size-8 shrink-0");
    expect(iconClass).not.toContain("border-transparent");
    expect(iconClass).not.toContain("flex-1");
    expect(iconClass).not.toContain("min-h-[44px]");
    expect(iconClass).not.toContain("w-full");
    expect(src).toMatch(
      /notificationTriggerVariant[\s\S]*variant === "topbar" \|\| variant === "icon" \? "outline"/,
    );
  });
});
