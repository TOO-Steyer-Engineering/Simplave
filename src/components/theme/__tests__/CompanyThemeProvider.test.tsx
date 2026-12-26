/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CompanyThemeProvider } from "@/components/theme/CompanyThemeProvider";

describe("CompanyThemeProvider shell height", () => {
  it("erzwingt kein min-h-screen über h-dvh, damit die iPhone-Tab-Bar nicht unter dem Viewport landet", () => {
    const { container } = render(
      <CompanyThemeProvider
        theme={{
          primary: "#0ea5e9",
          secondary: "#0ea5e9",
          accent: "#0ea5e9",
          background: "#f5f5f5",
        }}
        guiScale="standard"
        className="flex h-dvh max-h-dvh min-h-0 flex-col"
      >
        shell
      </CompanyThemeProvider>,
    );

    const root = container.firstElementChild as HTMLElement;
    expect(root.className).not.toContain("min-h-screen");
    expect(root.className).toContain("h-dvh");
    expect(root.className).toContain("max-h-dvh");
    expect(root.className).toContain("min-h-0");
  });
});
