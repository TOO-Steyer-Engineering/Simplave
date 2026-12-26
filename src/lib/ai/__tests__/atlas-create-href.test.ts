import { describe, expect, it } from "vitest";

import { atlasCreateHref, parseAtlasCreateQuery } from "../atlas-create-href";

describe("atlas-create-href", () => {
  it("setzt create=1 und optionale Prefill-Felder", () => {
    expect(atlasCreateHref("/dashboard/crm/leads", { company: "Nordbau" })).toBe(
      "/dashboard/crm/leads?create=1&company=Nordbau",
    );
    expect(atlasCreateHref("/dashboard/notes", { title: "Angebot" })).toContain("title=Angebot");
  });

  it("liest die Query für Dialog-Öffnen", () => {
    expect(parseAtlasCreateQuery("create=1&company=Nordbau")).toEqual({
      shouldOpen: true,
      prefill: { company: "Nordbau" },
    });
    expect(parseAtlasCreateQuery("filter=open").shouldOpen).toBe(false);
  });
});
