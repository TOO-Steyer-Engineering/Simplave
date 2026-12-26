import { describe, expect, it } from "vitest";
import { pillsAlreadyAreSiblings } from "@/lib/nav/pills-already-are-siblings";

describe("pillsAlreadyAreSiblings", () => {
  it("ist true wenn Cluster-hrefs den Geschwistern entsprechen", () => {
    expect(
      pillsAlreadyAreSiblings(
        ["/settings/app/locale", "/settings/app/design"],
        [
          { href: "/settings/app/design", label: "Design" },
          { href: "/settings/app/locale", label: "Sprache" },
        ],
      ),
    ).toBe(true);
  });

  it("ist false bei nur Hash-Ankern (keine Pill-hrefs)", () => {
    expect(
      pillsAlreadyAreSiblings(undefined, [
        { href: "/settings", label: "Einstellungen" },
        { href: "/company/legal", label: "Rechtliches" },
      ]),
    ).toBe(false);
    expect(
      pillsAlreadyAreSiblings([], [
        { href: "/settings", label: "Einstellungen" },
        { href: "/company/legal", label: "Rechtliches" },
      ]),
    ).toBe(false);
  });
});
