import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const projectIdDir = join(process.cwd(), "src/app/(main)/dashboard/projects/[projectId]");

describe("Dateien-Panel ohne Finanz-Kopie", () => {
  it("kopiert keine Angebots-PDFs in den Explorer", () => {
    const src = readFileSync(join(projectIdDir, "page.tsx"), "utf8");
    const start = src.indexOf("async function DateienPanel");
    const end = src.indexOf("async function MitgliederPanel");
    const panel = src.slice(start, end);
    expect(panel).not.toMatch(/finance-core-offers/);
    expect(panel).not.toMatch(/copyOffer/);
    expect(panel).toMatch(/hideRootCrumb/);
    expect(panel).toMatch(/files\.explorerHome/);
    expect(panel).not.toMatch(/rootLabel=\{name/);
  });
});
