import { describe, expect, it } from "vitest";
import { commitEditableValue } from "@/components/browse/commit-editable-value";

describe("commitEditableValue", () => {
  it("setzt next und behält es bei Erfolg", async () => {
    let value = "a";
    const result = await commitEditableValue({
      previous: "a",
      next: "b",
      setValue: (v) => {
        value = v;
      },
      save: async () => ({ ok: true as const }),
    });
    expect(result).toEqual({ ok: true });
    expect(value).toBe("b");
  });

  it("setzt next, dann previous bei Fehler", async () => {
    let value = "a";
    const result = await commitEditableValue({
      previous: "a",
      next: "b",
      setValue: (v) => {
        value = v;
      },
      save: async () => ({ ok: false as const, error: "nope" }),
    });
    expect(result).toEqual({ ok: false, error: "nope" });
    expect(value).toBe("a");
  });
});
