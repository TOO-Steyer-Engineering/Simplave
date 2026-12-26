import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../list-browse-filters-popover.tsx"),
  "utf8",
);

const triggerSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../browse-scope-popover-trigger.tsx"),
  "utf8",
);

describe("ListBrowseFiltersPopover", () => {
  it("nutzt den Header-Trigger und begrenzt Felder", () => {
    expect(source).toContain("BrowseScopePopoverTrigger");
    expect(source).toContain("takeListBrowseHeaderFilters");
  });
});

describe("BrowseScopePopoverTrigger", () => {
  it("vergrößert den Filter-Button auf Mobile auf 32×32px wie CloseButton size-8", () => {
    expect(triggerSource).toContain("LIST_BROWSE_SHELL_HEADER_MOBILE_ICON_BUTTON_CLASS");
    expect(triggerSource).toMatch(/isMobile && "!h-\[32px\] !w-\[32px\] !min-h-\[32px\] !min-w-\[32px\]"/);
  });
});
