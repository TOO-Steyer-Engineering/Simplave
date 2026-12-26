import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { APP_TABLE_SHELL_INSET_CLASS } from "@/lib/ui/list-table-patterns";

describe("Files AppTable inset shell", () => {
  it("entfernt den inneren Tabellenrahmen in TreePageSection (kein Box-in-Box)", () => {
    expect(APP_TABLE_SHELL_INSET_CLASS).toContain("border-0");
    expect(APP_TABLE_SHELL_INSET_CLASS).toContain("bg-transparent");

    for (const rel of [
      "src/components/files/FilesTable.tsx",
      "src/components/files/FilesSharesTable.tsx",
      "src/components/files/FilesCasesTable.tsx",
    ]) {
      const src = readFileSync(join(process.cwd(), rel), "utf8");
      expect(src).toMatch(/shellClassName=\{APP_TABLE_SHELL_INSET_CLASS\}/);
    }
  });
});
