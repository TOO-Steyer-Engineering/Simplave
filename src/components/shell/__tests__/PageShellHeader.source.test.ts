import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));

describe("PageShellHeader source", () => {
  it("enthält kein h1", () => {
    const src = readFileSync(join(dir, "../PageShellHeader.tsx"), "utf8");
    expect(src).not.toMatch(/<h1\b/);
  });

  it("hält Desktop-Aktionen in einer Zeile", () => {
    const src = readFileSync(join(dir, "../PageShellHeader.tsx"), "utf8");
    expect(src).toMatch(/flex-nowrap/);
    expect(src).not.toMatch(/flex-1 flex-wrap items-center/);
    expect(src).toMatch(/shrink-0 flex-nowrap items-center gap-2 overflow-visible/);
    expect(src).not.toMatch(/flex-1 flex-nowrap items-center gap-2 overflow-visible/);
  });
});

describe("ShellHubHeaderBar source", () => {
  it("enthält kein h1", () => {
    const src = readFileSync(
      join(dir, "../../navigation/ShellHubHeaderBar.tsx"),
      "utf8",
    );
    expect(src).not.toMatch(/<h1\b/);
  });
});
