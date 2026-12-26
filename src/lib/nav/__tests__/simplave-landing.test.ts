import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";

describe("Simplave landing", () => {
  it("leitet Login und MFA auf /today", () => {
    const login = readFileSync(new URL("../../../app/auth/login/actions.ts", import.meta.url), "utf8");
    const mfa = readFileSync(new URL("../../../app/auth/mfa/actions.ts", import.meta.url), "utf8");
    expect(login).toContain("Routes.heute");
    expect(mfa).toContain("Routes.heute");
    expect(Routes.heute).toBe("/today");
  });

  it("hält /heute als Redirect auf /today", () => {
    const alias = readFileSync(new URL("../../../app/(main)/heute/page.tsx", import.meta.url), "utf8");
    const today = readFileSync(new URL("../../../app/(main)/today/page.tsx", import.meta.url), "utf8");
    expect(alias).toContain("redirect");
    expect(alias).toContain("Routes.heute");
    expect(today).toContain("HeuteDayBand");
  });

  it("rundet Heute-Kacheln, Listen und Kind-Chips mit 5px wie Buttons", () => {
    const band = readFileSync(
      new URL("../../../components/heute/HeuteDayBand.tsx", import.meta.url),
      "utf8",
    );
    expect(band).toContain("rounded-[5px] border py-1.5");
    expect(band).toContain("overflow-hidden rounded-[5px] border border-[var(--color-divider)]");
    expect(band).toContain("self-start rounded-[5px] border px-1.5");
  });
});
