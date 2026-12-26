import { describe, expect, it } from "vitest";
import { mailAiUserErrorKey } from "../mail-ai-user-error";

describe("mailAiUserErrorKey", () => {
  it("separates translator downtime from the local LLM", () => {
    expect(mailAiUserErrorKey(503, "Translate service is not configured.")).toBe(
      "mail.ai.translateUnavailable",
    );
    expect(mailAiUserErrorKey(503, "Translate timeout")).toBe("mail.ai.translateTimeout");
    expect(mailAiUserErrorKey(503, "Local LLM is not configured.")).toBe("mail.ai.unavailable");
    expect(mailAiUserErrorKey(500, "LLM timeout")).toBe("mail.ai.timeout");
  });
});
