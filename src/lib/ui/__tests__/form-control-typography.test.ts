/** @vitest-environment node */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { formControlTypographyClass } from "@/lib/ui/form-control-typography";

describe("formControlTypographyClass", () => {
  it("nutzt 16px auf Phone und text-sm ab md", () => {
    expect(formControlTypographyClass).toContain("text-base");
    expect(formControlTypographyClass).toContain("md:text-sm");
  });

  it("wird in Form-Primitives geteilt", () => {
    const files = [
      "src/components/ui/input.tsx",
      "src/components/ui/textarea.tsx",
      "src/components/ui/native-select.tsx",
      "src/components/ui/date-picker.tsx",
      "src/components/ui/select.tsx",
    ];
    for (const file of files) {
      const src = readFileSync(join(process.cwd(), file), "utf8");
      expect(src).toContain("formControlTypographyClass");
    }
  });
});
