/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CompanySection } from "@/components/company/CompanyPage";

describe("CompanySection chrome", () => {
  it("zeichnet die Section-Kante dezent wie ui-stat-card", () => {
    const { container } = render(<CompanySection title="Stammdaten">Inhalt</CompanySection>);
    const section = container.querySelector("section");
    expect(section?.className).toContain("border-[color:var(--shell-border-subtle)]");
  });
});
