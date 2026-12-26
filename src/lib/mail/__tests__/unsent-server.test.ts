import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/database/server", () => ({ createServiceRoleClient: async () => ({}) }));

import { isUnsent } from "@/lib/mail/unsent.server";

describe("isUnsent", () => {
  const now = new Date("2026-10-27T12:00:00Z");
  it("abgelehnte Mails immer, wartende erst nach 10 Minuten", () => {
    expect(isUnsent({ send_status: "failed", created_at: "2026-10-27T11:59:00Z" }, now)).toBe(true);
    expect(isUnsent({ send_status: "queued", created_at: "2026-10-27T11:55:00Z" }, now)).toBe(false);
    expect(isUnsent({ send_status: "queued", created_at: "2026-10-27T11:45:00Z" }, now)).toBe(true);
    expect(isUnsent({ send_status: "sent", created_at: "2026-10-27T10:00:00Z" }, now)).toBe(false);
    expect(isUnsent({ send_status: "failed", created_at: "2026-10-27T10:00:00Z", direction: "inbound" }, now)).toBe(false);
  });
});
