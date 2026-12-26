import { describe, expect, it } from "vitest";
import { collectionsErrorMessage } from "@/lib/work-collections/error-messages";

describe("collectionsErrorMessage", () => {
  const t = (key: string) => key;

  it("mappt forbidden", () => {
    expect(collectionsErrorMessage(t, "forbidden")).toBe("collections.errors.forbidden");
  });

  it("mappt service codes update_failed und invalid_grantee", () => {
    expect(collectionsErrorMessage(t, "update_failed")).toBe("collections.errors.update_failed");
    expect(collectionsErrorMessage(t, "invalid_grantee")).toBe("collections.errors.invalid_grantee");
  });

  it("mappt unbekannte codes auf unknown", () => {
    expect(collectionsErrorMessage(t, "insert_failed")).toBe("collections.errors.unknown");
    expect(collectionsErrorMessage(t, "something_else")).toBe("collections.errors.unknown");
  });
});
