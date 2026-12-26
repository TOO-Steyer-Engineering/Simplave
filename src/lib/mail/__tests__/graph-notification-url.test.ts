import { afterEach, describe, expect, it, vi } from "vitest";

import { mailGraphNotificationUrl } from "@/lib/mail/graph-notification-url";

describe("mailGraphNotificationUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("builds the public Graph notification endpoint from EASYERP_PUBLIC_APP_URL", () => {
    vi.stubEnv("EASYERP_PUBLIC_APP_URL", "https://simplave.example.com/");
    expect(mailGraphNotificationUrl()).toBe("https://simplave.example.com/api/mail/graph/notifications");
  });
});
