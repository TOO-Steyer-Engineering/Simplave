/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FilesSpaceList } from "@/components/files/FilesSpaceList";

describe("FilesSpaceList tabs", () => {
  it("nutzt denselben Pill-Switcher wie Umsatz → Gewinn", () => {
    render(
      <FilesSpaceList
        layout="tabs"
        label="Dateiablage"
        selectedId="personal$1"
        onSelect={vi.fn()}
        spaces={[
          { id: "personal$1", name: "Persönlich", kind: "personal" },
          { id: "company$2", name: "Unternehmen", kind: "company" },
        ]}
      />,
    );

    const nav = screen.getByRole("navigation", { name: "Dateiablage" });
    expect(nav.className).toContain("rounded-lg");
    expect(nav.className).toContain("border-[color:var(--shell-border-strong)]");
    expect(screen.getByRole("button", { name: "Persönlich" }).getAttribute("aria-current")).toBe(
      "true",
    );
    expect(screen.queryByRole("list")).toBeNull();
  });
});
