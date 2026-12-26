import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const panelSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../CollectionMembersPanel.tsx"),
  "utf8",
);

describe("CollectionMembersPanel", () => {
  it("bietet oben rechts immer ein Mitglieder-Hinzufügen, auch wenn schon Mitglieder da sind", () => {
    expect(panelSource).toMatch(/collections\.addMember/);
    expect(panelSource).toMatch(/searchCollectionShareCandidates/);
    expect(panelSource).toMatch(/addCollectionShare/);
    expect(panelSource).not.toMatch(/canMutate && !hasEveryone/);
  });
});
