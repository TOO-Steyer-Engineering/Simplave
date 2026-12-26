/** @vitest-environment jsdom */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("HrCoreAssetsTabs", () => {
  it("hat keine Content-Pill-Nav mehr — Sections sitzen im Shell NativeSelect", () => {
    const src = readFileSync(
      join(process.cwd(), "src/app/(main)/dashboard/inventory/assets/HrCoreAssetsTabs.tsx"),
      "utf8",
    );
    expect(src).not.toMatch(/StickySectionAnchorNav/);
    expect(src).not.toMatch(/shell-border-strong/);
  });
});

describe("Assets page section chrome", () => {
  it("hält die äußere TreePageSection transparent und ohne Borderfarbe", () => {
    const pageSrc = readFileSync(
      join(process.cwd(), "src/app/(main)/dashboard/inventory/assets/page.tsx"),
      "utf8",
    );
    expect(pageSrc).toMatch(/border-transparent/);
    expect(pageSrc).toMatch(/bg-transparent/);
    expect(pageSrc).toMatch(/shadow-none/);
    expect(pageSrc).toMatch(/flex min-h-0 flex-1 flex-col gap-4/);
    expect(pageSrc).not.toMatch(/space-y-/);
    expect(pageSrc).toMatch(/embeddedInHub/);
  });

  it("leitet die Legacy-Assets-URL in den Lager-Hub um, damit die L3-Tableiste bleibt", () => {
    const pageSrc = readFileSync(
      join(process.cwd(), "src/app/(main)/dashboard/inventory/assets/page.tsx"),
      "utf8",
    );
    expect(pageSrc).toMatch(/lagerAssetsLegacySearchToHubHref/);
    expect(pageSrc).toMatch(/if\s*\(\s*!embeddedInHub\s*\)/);
    expect(pageSrc).toMatch(/redirect\(/);
    expect(pageSrc).not.toMatch(/AssetsSectionHeader/);
  });
});

describe("Assets actions bleiben im Lager-Hub", () => {
  it("leitet Kleidergrößen und andere Saves auf Hub-tab=assets zurück", () => {
    const actionsSrc = readFileSync(
      join(process.cwd(), "src/app/(main)/dashboard/inventory/assets/actions.ts"),
      "utf8",
    );
    expect(actionsSrc).toMatch(/lagerAssetsHubHref/);
    expect(actionsSrc).toMatch(/lagerAssetsHubHref\("clothing"/);
    expect(actionsSrc).not.toMatch(/\$\{ASSETS_PATH\}\?tab=clothing/);
    expect(actionsSrc).not.toMatch(/\$\{ASSETS_PATH\}\?tab=assign/);
    expect(actionsSrc).not.toMatch(/\$\{ASSETS_PATH\}\?tab=categories/);
  });
});

describe("HrCoreAssetsClient header", () => {
  it("setzt keinen zweiten H1 Inventarliste neben TreePageHeader", () => {
    const clientSrc = readFileSync(
      join(process.cwd(), "src/app/(main)/dashboard/inventory/assets/HrCoreAssetsClient.tsx"),
      "utf8",
    );
    expect(clientSrc).toMatch(/showTitle=\{false\}/);
    expect(clientSrc).not.toMatch(/sections\.inventoryList/);
  });
});
