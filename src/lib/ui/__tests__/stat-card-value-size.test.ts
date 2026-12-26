import { describe, expect, it } from "vitest";

import { statCardValueSizeClass } from "../stat-card-value-size";

describe("statCardValueSizeClass", () => {
  it("verwendet die größte Stufe für kurze Werte", () => {
    expect(statCardValueSizeClass("12", "emphasis")).toContain("text-2xl");
    expect(statCardValueSizeClass("€ 1.200", "compact")).toContain("text-xl");
  });

  it("verkleinert sehr lange formatierte Beträge", () => {
    const large = "KZT 1,221,440,373.00";
    expect(statCardValueSizeClass(large, "emphasis")).toContain("text-xs");
    expect(statCardValueSizeClass(large, "compact")).toContain("text-xs");
  });
});
