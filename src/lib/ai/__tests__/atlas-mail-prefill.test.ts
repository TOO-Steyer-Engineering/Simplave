import { describe, expect, it } from "vitest";

import { atlasDialogPrefillToCompose } from "../atlas-mail-prefill";

describe("atlasDialogPrefillToCompose", () => {
  it("mappt Empfänger, Betreff und Text auf ComposePrefill", () => {
    expect(
      atlasDialogPrefillToCompose({
        to: "ada@nordbau.example",
        toName: "Ada",
        subject: "Baubesprechung",
        body: "Kannst du morgen?",
      }),
    ).toEqual({
      to: [{ address: "ada@nordbau.example", name: "Ada" }],
      subject: "Baubesprechung",
      bodyText: "Kannst du morgen?",
    });
  });

  it("liefert leeres Prefill ohne Felder", () => {
    expect(atlasDialogPrefillToCompose({})).toEqual({});
  });
});
