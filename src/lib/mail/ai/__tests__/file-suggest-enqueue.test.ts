import { describe, expect, it } from "vitest";

import { fileSuggestJobLastErrorFromRows, requireMailJobInsert } from "../file-suggest-enqueue";

describe("requireMailJobInsert", () => {
  it("wirft wenn der Queue-Insert fehlschlaegt", () => {
    expect(() => requireMailJobInsert({ message: "RLS" })).toThrow(/mail.jobs insert failed: RLS/);
  });

  it("ist still wenn kein Fehler kommt", () => {
    expect(() => requireMailJobInsert(null)).not.toThrow();
  });

  it("nimmt den ersten Queue-Fehler", () => {
    expect(
      fileSuggestJobLastErrorFromRows([
        { last_error: null },
        { last_error: " file suggest unauthorized (401) " },
      ]),
    ).toBe("file suggest unauthorized (401)");
  });
});
