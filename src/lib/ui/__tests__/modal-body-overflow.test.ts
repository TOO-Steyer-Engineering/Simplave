import { describe, expect, it } from "vitest";
import {
  formDialogFillBodyClass,
  formDialogFillGridScrollClass,
  formDialogFormClass,
  installerDialogBodyScrollClass,
  modalDialogBodyInnerClass,
  modalDialogBodyScrollClass,
  modalDialogSizeClass,
} from "@/lib/ui/dialog-form-patterns";

describe("Modal body overflow", () => {
  it("unterbindet seitlichen Scroll im Dialog-Body", () => {
    expect(modalDialogBodyScrollClass).toContain("overflow-x-hidden");
    expect(modalDialogBodyScrollClass).toContain("overflow-y-auto");
    expect(modalDialogBodyInnerClass).toContain("min-w-0");
    expect(formDialogFormClass).toContain("min-w-0");
    expect(installerDialogBodyScrollClass).toContain("overflow-x-hidden");
    expect(installerDialogBodyScrollClass).toContain("overflow-y-auto");
    expect(installerDialogBodyScrollClass).toContain("min-h-0");
  });

  it("begrenzt die Modal-Höhe und lässt Fill-Inhalte senkrecht scrollen", () => {
    expect(modalDialogSizeClass).toContain("min-h-0");
    expect(formDialogFillBodyClass).toContain("min-h-0");
    expect(formDialogFillBodyClass).toContain("overflow-y-auto");
    expect(formDialogFillGridScrollClass).toContain("shrink-0");
    expect(formDialogFillGridScrollClass).not.toContain("flex-1");
    expect(formDialogFillGridScrollClass).toContain("min-h-0");
  });
});
