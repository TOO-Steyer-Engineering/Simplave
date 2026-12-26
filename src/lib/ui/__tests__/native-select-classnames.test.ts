import { describe, expect, it } from "vitest";
import {
  nativeSelectUsesDefaultChrome,
  splitNativeSelectClassName,
} from "../native-select-classnames";

describe("splitNativeSelectClassName", () => {
  it("puts ui-input and border on the select, layout on the wrapper", () => {
    expect(splitNativeSelectClassName("ui-input mt-1 w-full")).toEqual({
      wrapper: "mt-1 w-full",
      select: "ui-input",
    });
    expect(splitNativeSelectClassName("w-full rounded-lg border px-2 py-1.5 text-sm")).toEqual({
      wrapper: "w-full",
      select: "rounded-lg border px-2 py-1.5 text-sm",
    });
  });

  it("puts height tokens on the select so h-10 can match Input", () => {
    expect(splitNativeSelectClassName("h-10 w-full")).toEqual({
      wrapper: "w-full",
      select: "h-10",
    });
  });
});

describe("nativeSelectUsesDefaultChrome", () => {
  it("keeps rounded-lg/border when only size is passed (legal-form dropdown)", () => {
    expect(nativeSelectUsesDefaultChrome("")).toBe(true);
    expect(nativeSelectUsesDefaultChrome("h-10")).toBe(true);
    expect(nativeSelectUsesDefaultChrome("h-10 text-sm")).toBe(true);
  });

  it("keeps default height when only formSheetControlClass border color is passed", () => {
    expect(nativeSelectUsesDefaultChrome("border-[color:var(--shell-border-strong)]")).toBe(true);
    expect(nativeSelectUsesDefaultChrome("!border-[color:var(--shell-border-strong)]")).toBe(true);
  });

  it("skips default chrome when the caller already draws a box", () => {
    expect(nativeSelectUsesDefaultChrome("ui-input")).toBe(false);
    expect(nativeSelectUsesDefaultChrome("rounded-lg border px-2 py-1.5 text-sm")).toBe(false);
    expect(nativeSelectUsesDefaultChrome("border-input")).toBe(false);
  });
});
