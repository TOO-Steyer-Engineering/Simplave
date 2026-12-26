import { describe, expect, it } from "vitest";
import { datevMappingFromRows, datevRowsFromMapping } from "@/lib/finance/datev/mapping-from-rows";
import { skr03Preset } from "@/lib/finance/datev/presets";

describe("datevMappingFromRows", () => {
  it("round-trips an SKR03 preset through table rows", () => {
    const preset = skr03Preset();
    const rows = datevRowsFromMapping(preset);
    const restored = datevMappingFromRows({ skr: "SKR03", ...rows });
    expect(restored).toEqual(preset);
  });
});
