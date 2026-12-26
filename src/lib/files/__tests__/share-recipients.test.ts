/**
 * Die Regel, die entscheidet, wer eine Freigabe empfangen darf.
 *
 * Sie steht in einem reinen Modul, weil sie zweimal gebraucht wird: die
 * Auswahlliste des Dialogs filtert damit, und die Teilen-Route prueft damit
 * noch einmal, statt der Auswahl zu vertrauen. Geprueft wird deshalb vor allem
 * der abgewiesene Fall -- ein fremder Mandant ist die eine Grenze, die oCIS
 * selbst nicht kennt.
 */
import { describe, expect, it } from "vitest";

import {
  filterShareRecipients,
  isShareRecipientAllowed,
  sharePersonLabel,
} from "../share-recipients";

const access = { profileId: "me", tenantId: "t1" };

describe("filterShareRecipients", () => {
  it("zeigt Kolleginnen desselben Mandanten", () => {
    expect(
      filterShareRecipients([{ id: "p2", tenantId: "t1", displayName: "Mila" }], access),
    ).toEqual([{ id: "p2", displayName: "Mila" }]);
  });

  it("laesst fremde Mandanten weg", () => {
    expect(
      filterShareRecipients([{ id: "p3", tenantId: "t2", displayName: "Fremd" }], access),
    ).toEqual([]);
  });

  it("laesst die eigene Person weg", () => {
    expect(
      filterShareRecipients([{ id: "me", tenantId: "t1", displayName: "Ich" }], access),
    ).toEqual([]);
  });

  it("sortiert nach Anzeigename", () => {
    const result = filterShareRecipients(
      [
        { id: "b", tenantId: "t1", displayName: "Zoe" },
        { id: "a", tenantId: "t1", displayName: "Anna" },
      ],
      access,
    );
    expect(result.map((r) => r.displayName)).toEqual(["Anna", "Zoe"]);
  });

  it("gibt nur Kennung und Anzeigename heraus", () => {
    // Der Mandant der Kandidatin ist eine Angabe der Serverseite und hat in
    // der Antwort an den Browser nichts zu suchen.
    const [recipient] = filterShareRecipients(
      [{ id: "p2", tenantId: "t1", displayName: "Mila" }],
      access,
    );
    expect(Object.keys(recipient)).toEqual(["id", "displayName"]);
  });
});

describe("isShareRecipientAllowed", () => {
  it("laesst eine Kollegin desselben Mandanten zu", () => {
    expect(isShareRecipientAllowed({ id: "p2", tenantId: "t1" }, access)).toBe(true);
  });

  it("weist ein Profil aus einem fremden Mandanten ab", () => {
    expect(isShareRecipientAllowed({ id: "p3", tenantId: "t2" }, access)).toBe(false);
  });

  it("weist die eigene Person ab", () => {
    expect(isShareRecipientAllowed({ id: "me", tenantId: "t1" }, access)).toBe(false);
  });

  it("weist eine leere Kennung und einen leeren Mandanten ab", () => {
    // Eine leere Angabe ist keine Uebereinstimmung: sonst genuegte eine Zeile
    // ohne Mandant, um an einem Zugriffskontext ohne Mandant vorbeizukommen.
    expect(isShareRecipientAllowed({ id: "", tenantId: "t1" }, access)).toBe(false);
    expect(isShareRecipientAllowed({ id: "p2", tenantId: "" }, access)).toBe(false);
    expect(isShareRecipientAllowed({ id: "p2", tenantId: "" }, { profileId: "me", tenantId: "" })).toBe(
      false,
    );
  });
});

describe("sharePersonLabel", () => {
  it("behaelt einen vorhandenen Namen", () => {
    expect(sharePersonLabel("Tom Wolf", "Unbekannter Benutzer")).toBe("Tom Wolf");
  });

  it("ersetzt eine leere oder nur aus Leerzeichen bestehende Angabe", () => {
    // Der Dialog darf keine Zeile ohne Person zeigen: Entziehen ohne Namen
    // laesst nicht erkennen, wem das Recht genommen wird.
    expect(sharePersonLabel("", "Unbekannter Benutzer")).toBe("Unbekannter Benutzer");
    expect(sharePersonLabel("   ", "Unbekannter Benutzer")).toBe("Unbekannter Benutzer");
  });
});
