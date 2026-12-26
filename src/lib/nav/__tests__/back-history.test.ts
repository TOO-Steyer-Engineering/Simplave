import { describe, expect, it } from "vitest";

import { nextBackStack } from "../back-history";

describe("nextBackStack", () => {
  it("hängt neue Seiten an", () => {
    expect(nextBackStack(["/a"], "/b")).toEqual(["/a", "/b"]);
  });
  it("Zurück auf die vorletzte Seite nimmt die letzte heraus", () => {
    expect(nextBackStack(["/sales?tab=orders", "/projects/1"], "/sales?tab=orders")).toEqual(["/sales?tab=orders"]);
  });
  it("Reiterwechsel auf derselben Seite ersetzt den Eintrag", () => {
    expect(nextBackStack(["/x", "/sales?tab=offers"], "/sales?tab=orders")).toEqual(["/x", "/sales?tab=orders"]);
  });
  it("gleiche Adresse ändert nichts", () => {
    expect(nextBackStack(["/a", "/b"], "/b")).toEqual(["/a", "/b"]);
  });
  it("eine Weiterleitung zählt nicht als eigene Station", () => {
    // Dashboard → Einstellungen (leitet sofort weiter) → Sprache: Zurück führt zum Dashboard.
    expect(
      nextBackStack(["/dashboard", "/settings"], "/settings/app/locale", { previousWasRedirect: true }),
    ).toEqual(["/dashboard", "/settings/app/locale"]);
  });
});
