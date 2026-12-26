/** @vitest-environment jsdom */

import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { isSiteFieldPath, readPhoneWorkView, writePhoneWorkView } from "@/lib/nav/phone-work-view";

describe("phone work view", () => {
  it("bleibt auf der vollen App, solange nichts gespeichert ist", () => {
    window.localStorage.clear();
    expect(readPhoneWorkView()).toBe("full");
  });

  it("speichert die Baustelle als Startansicht", () => {
    writePhoneWorkView("site");
    expect(readPhoneWorkView()).toBe("site");
    writePhoneWorkView("full");
    expect(readPhoneWorkView()).toBe("full");
  });

  it("erkennt nur den Baustellen-Pfad", () => {
    expect(isSiteFieldPath(Routes.site)).toBe(true);
    expect(isSiteFieldPath(`${Routes.site}/extra`)).toBe(true);
    expect(isSiteFieldPath(Routes.dashboard)).toBe(false);
  });
});
