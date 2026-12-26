import { describe, expect, it } from "vitest";

import de from "@/i18n/messages/de";
import en from "@/i18n/messages/en";

describe("inventory equipment copy", () => {
  it("vermeidet das Wort Asset in der deutschen Ausstattungs-UI", () => {
    expect(de.dashboard.personnel.hrCore.assets.createAsset).not.toMatch(/asset/i);
    expect(de.dashboard.personnel.hrCore.assets.createAsset).toMatch(/Ausstattung/i);
  });

  it("nutzt equipment statt asset im englischen Anlegen-Button", () => {
    expect(en.dashboard.personnel.hrCore.assets.createAsset).not.toMatch(/\basset\b/i);
    expect(en.dashboard.personnel.hrCore.assets.createAsset).toMatch(/equipment/i);
  });
});
