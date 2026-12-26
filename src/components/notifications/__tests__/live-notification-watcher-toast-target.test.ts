import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("LiveNotificationWatcher toast target", () => {
  it("nutzt notificationToastApi statt appToast", () => {
    const src = readFileSync("src/components/notifications/LiveNotificationWatcher.tsx", "utf8");
    expect(src).toContain("notificationToastApi");
    expect(src).not.toContain('from "@/lib/ui/app-toast"');
  });
});
