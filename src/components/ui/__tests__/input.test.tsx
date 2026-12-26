/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

describe("Input", () => {
  it("keeps the text-selection highlight inside the h-8 field", () => {
    const { container } = render(<Input />);
    const input = container.querySelector("input");
    const tokens = input?.className.split(/\s+/) ?? [];

    // Inner box of h-8 + 1px border is 30px. Extra py clips WebKit's selection overlay.
    expect(tokens).toContain("py-0");
    expect(tokens).toContain("leading-[1.875rem]");
    expect(tokens).not.toContain("py-1");
    expect(tokens).not.toContain("leading-5");
    expect(input?.className).toMatch(/\bselection:bg-primary\b/);
    expect(input?.className).toMatch(/\bselection:text-primary-foreground\b/);
  });

  it("uses the same 32px bordered chrome as NativeSelect", () => {
    const { container } = render(<Input />);
    const input = container.querySelector("input");

    expect(input?.className).toMatch(/\bh-8\b/);
    expect(input?.className).toMatch(/\bmin-h-8\b/);
    expect(input?.className).toMatch(/\bshrink-0\b/);
    expect(input?.className).toMatch(/\bbox-border\b/);
    expect(input?.className).toMatch(/\bappearance-none\b/);
    expect(input?.className).toMatch(/\bborder\b/);
    expect(input?.className).toContain("!border-[color:var(--input)]");
    expect(input?.className).toContain("rounded-[5px]");
  });

  it("uses split horizontal padding so icon fields can override pl without fighting px", () => {
    const { container } = render(<Input className="pl-9" />);
    const input = container.querySelector("input");
    const tokens = input?.className.split(/\s+/) ?? [];

    expect(tokens).toContain("pl-9");
    expect(tokens).toContain("pr-2.5");
    expect(tokens).not.toContain("px-2.5");
    expect(tokens).not.toContain("pl-2.5");
  });

  it("hides native search decorations so a custom icon does not overlap text", () => {
    const { container } = render(<Input type="search" />);
    const input = container.querySelector("input");

    expect(input?.className).toMatch(/webkit-search-decoration/);
    expect(input?.className).toMatch(/webkit-search-cancel-button/);
  });
});

describe("Textarea", () => {
  it("uses the same selection highlight as other form controls", () => {
    const { container } = render(<Textarea />);
    const textarea = container.querySelector("textarea");

    expect(textarea?.className).toMatch(/\bselection:bg-primary\b/);
    expect(textarea?.className).toMatch(/\bselection:text-primary-foreground\b/);
    expect(textarea?.className).toMatch(/\bappearance-none\b/);
    expect(textarea?.className).toContain("!border-[color:var(--input)]");
  });
});
