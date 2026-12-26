import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const GOEY_PKG = ["goey", "toast"].join("-");
const GOOEY_FILE = ["gooey", "toaster"].join("-");

describe("toast stack without goey", () => {
  it("layout hat keine goey-Imports", () => {
    const layout = readFileSync(path.join(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(layout).not.toContain(GOEY_PKG);
    expect(layout).not.toContain(GOOEY_FILE);
  });

  it("package.json enthält die alte Toast-Dependency nicht", () => {
    const pkg = JSON.parse(readFileSync(path.join(process.cwd(), "package.json"), "utf8"));
    expect(pkg.dependencies?.[GOEY_PKG]).toBeUndefined();
  });
});
