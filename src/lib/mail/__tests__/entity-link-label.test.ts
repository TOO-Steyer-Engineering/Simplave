import { describe, expect, it } from "vitest";

import { entityLinkKey, resolveEntityLinkDisplayLabel } from "../entity-link-label";

describe("entityLinkKey", () => {
  it("normalisiert UUID-Großschreibung", () => {
    expect(entityLinkKey("project", "9CECE945-AAAA-BBBB-CCCC-DDDDEEEEFFFF")).toBe(
      "project:9cece945-aaaa-bbbb-cccc-ddddeeeeffff",
    );
  });
});

describe("resolveEntityLinkDisplayLabel", () => {
  it("bevorzugt entity_label vom Server", () => {
    expect(
      resolveEntityLinkDisplayLabel({
        entityType: "project",
        entityId: "9cece945-aaaa-bbbb-cccc-ddddeeeeffff",
        entityLabel: "Nordbau Dachsanierung",
        labelByKey: new Map([["project:9cece945-aaaa-bbbb-cccc-ddddeeeeffff", "ignored"]]),
      }),
    ).toBe("Nordbau Dachsanierung");
  });

  it("nutzt Label-Map wenn entity_label fehlt", () => {
    expect(
      resolveEntityLinkDisplayLabel({
        entityType: "project",
        entityId: "9CECE945-aaaa-bbbb-cccc-ddddeeeeffff",
        labelByKey: new Map([
          ["project:9cece945-aaaa-bbbb-cccc-ddddeeeeffff", "Atlas Umbau"],
        ]),
      }),
    ).toBe("Atlas Umbau");
  });

  it("fällt nur ohne Label auf Kurz-ID zurück", () => {
    expect(
      resolveEntityLinkDisplayLabel({
        entityType: "project",
        entityId: "9cece945-aaaa-bbbb-cccc-ddddeeeeffff",
      }),
    ).toBe("9cece945");
  });
});
