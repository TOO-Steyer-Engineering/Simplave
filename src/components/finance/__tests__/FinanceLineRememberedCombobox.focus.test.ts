import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../FinanceLineRememberedCombobox.tsx"),
  "utf8",
);

describe("FinanceLineRememberedCombobox focus", () => {
  it("keeps the input focused while the suggestions stay open", () => {
    expect(source).toMatch(/initialFocus=\{false\}/);
    expect(source).toMatch(/finalFocus=\{false\}/);
    expect(source).toMatch(/modal=\{false\}/);
    // Base UI emits kebab-case reasons ("focus-out"), not camelCase ("focusOut").
    expect(source).toMatch(/["']focus-out["']/);
    expect(source).not.toMatch(/["']focusOut["']/);
    expect(source).not.toMatch(/PopoverTrigger/);
    expect(source).not.toMatch(/onBlur=\{[\s\S]*setOpen\(false\)/);
  });

  it("ignores focus-out only while the free-text input still owns focus", () => {
    expect(source).toMatch(/details\?\.reason === ["']focus-out["']/);
    expect(source).toMatch(/anchorRef\.current\?\.contains\(/);
  });
});
