import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { redactError } from "@/lib/monitoring/diagnostics.server";

describe("redactError", () => {
  it("macht Adressen unkenntlich und kürzt", () => {
    expect(redactError("550 Mailbox kunde@example.com not found")).toBe("550 Mailbox <adresse> not found");
    expect(redactError("x".repeat(1000))?.length).toBe(400);
    expect(redactError(null)).toBeNull();
  });
});
