import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("TimeTrackingPunchDialog chrome", () => {
  it("öffnet die Stempeluhr als rechte Leiste", () => {
    const src = readFileSync(
      new URL("../../../components/self-service/TimeTrackingPunchDialog.tsx", import.meta.url),
      "utf8",
    );
    expect(src).toContain("CreateSideSheet");
    expect(src).toContain('inset="sheet"');
    expect(src).not.toContain("timeTrackingPunchDialogContentClass");
  });
});
