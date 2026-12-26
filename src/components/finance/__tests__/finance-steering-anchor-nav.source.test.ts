import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const financeDir = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("Finance steering jump-nav", () => {
  it("hängt die Handy-Ankerleiste Überblick/Bald fällig/Offen/Gezahlt nicht mehr ein", () => {
    const page = readFileSync(
      join(financeDir, "../../app/(main)/dashboard/finance/steering/page.tsx"),
      "utf8",
    );
    expect(page).not.toContain("FinanceSteeringAnchorNav");
  });
});
