/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ModuleHubTabPlaceholder } from "../ModuleHubTabPlaceholder";

describe("ModuleHubTabPlaceholder", () => {
  it("rendert einen Anchor mit dem Legacy-href", () => {
    render(<ModuleHubTabPlaceholder legacyHref="/dashboard/finance/finance-core-offers" />);
    const link = screen.getByRole("link", { name: /listenroute/i });
    expect(link.getAttribute("href")).toBe("/dashboard/finance/finance-core-offers");
  });
});
