/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SHELL_TAB_CHROME_NATIVE_SELECT_CLASS } from "@/components/nav/ContextTabs";
import { NativeSelect } from "@/components/ui/native-select";
import { formDialogControlClass, formSheetControlClass } from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";

describe("NativeSelect sheet chrome", () => {
  it("keeps h-8 rounded-lg when only formSheetControlClass is passed", () => {
    const { container } = render(
      <NativeSelect
        id="from_warehouse_id"
        className={cn(formDialogControlClass, formSheetControlClass)}
      >
        <option value="">Lager</option>
      </NativeSelect>,
    );
    const select = container.querySelector("#from_warehouse_id");

    expect(select?.className).toMatch(/\bh-8\b/);
    expect(select?.className).toMatch(/\brounded-lg\b/);
    expect(select?.className).toMatch(/\bborder\b/);
    expect(select?.className).toContain("border-[color:var(--shell-border-strong)]");
  });

  it("reserves right padding for the chevron when shell tab chrome passes px-2.5", () => {
    const { container } = render(
      <NativeSelect size="sm" className={SHELL_TAB_CHROME_NATIVE_SELECT_CLASS}>
        <option value="locale">Allgemein</option>
      </NativeSelect>,
    );
    const select = container.querySelector("[data-slot='native-select']");

    expect(select?.className).toMatch(/\bpr-8\b/);
    expect(select?.className).not.toMatch(/\bpr-2\.5\b/);
  });
});
