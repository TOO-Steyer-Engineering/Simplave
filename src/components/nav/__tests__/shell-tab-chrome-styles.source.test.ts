/** @vitest-environment node */

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const styles = readFileSync(
  new URL("../shell-tab-chrome-styles.ts", import.meta.url),
  "utf8",
);

describe("SHELL_CONTEXT_TABS_LIST_CLASS", () => {
  it("startet Tabs links und lässt die Liste auf Inhaltsbreite wachsen (Scroll statt Zentrierung)", () => {
    expect(styles).toMatch(/SHELL_CONTEXT_TABS_LIST_CLASS[\s\S]*justify-start/);
    expect(styles).toMatch(/SHELL_CONTEXT_TABS_LIST_CLASS[\s\S]*w-max/);
    expect(styles).toMatch(/SHELL_CONTEXT_TABS_LIST_CLASS[\s\S]*flex-none/);
  });
});
