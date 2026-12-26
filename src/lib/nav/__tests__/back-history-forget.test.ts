// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";

import { forgetBackPath } from "../back-history";

describe("forgetBackPath", () => {
  beforeEach(() => window.sessionStorage.clear());

  it("nimmt die gelöschte Seite heraus und liefert die Seite davor", () => {
    window.sessionStorage.setItem(
      "simplave.backStack",
      JSON.stringify(["/vendors/v1?tab=documents", "/purchase-orders/p1", "/purchase-orders/p1?edit=1"]),
    );
    expect(forgetBackPath("/purchase-orders/p1")).toBe("/vendors/v1?tab=documents");
    expect(JSON.parse(window.sessionStorage.getItem("simplave.backStack") ?? "[]")).toEqual(["/vendors/v1?tab=documents"]);
  });

  it("ohne Verlauf null", () => {
    expect(forgetBackPath("/purchase-orders/p1")).toBeNull();
  });
});
