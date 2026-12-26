/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
});

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/finance/steering",
}));

import { StickySectionAnchorNav } from "@/components/ui/sticky-section-anchor-nav";

describe("StickySectionAnchorNav", () => {
  it("rendert Hash-Anker wie Umsatz → Gewinn", () => {
    render(
      <StickySectionAnchorNav
        ariaLabel="Finanz-Steuerung: Ansicht wählen"
        activeId="cash"
        anchors={[
          { id: "analyse", label: "Überblick" },
          { id: "cash", label: "Bald fällig" },
        ]}
      />,
    );

    const active = screen.getByRole("link", { name: "Bald fällig" });
    expect(active.getAttribute("href")).toBe("#cash");
    expect(active.getAttribute("aria-current")).toBe("location");
    expect(screen.getByRole("link", { name: "Überblick" }).getAttribute("href")).toBe(
      "#analyse",
    );
    expect(screen.getByRole("navigation").className).toContain("rounded-lg");
    expect(screen.getByRole("navigation").className).toContain("border-[color:var(--shell-border-strong)]");
  });

  it("rendert Routen-Tabs als echte Links", () => {
    render(
      <StickySectionAnchorNav
        ariaLabel="Allgemein"
        activeId="/settings/app/design"
        anchors={[
          { id: "/settings/app/locale", href: "/settings/app/locale", label: "Sprache" },
          { id: "/settings/app/design", href: "/settings/app/design", label: "Design" },
        ]}
      />,
    );

    const design = screen.getByRole("link", { name: "Design" });
    expect(design.getAttribute("href")).toBe("/settings/app/design");
    expect(design.getAttribute("aria-current")).toBe("page");
  });

  it("rendert In-Page-Tabs ohne sticky Shell-Wrapper", () => {
    const { container } = render(
      <StickySectionAnchorNav
        sticky={false}
        ariaLabel="Mitarbeiterabschnitte"
        activeId="org"
        anchors={[
          { id: "core", href: "/e?tab=core", label: "Stammdaten" },
          { id: "org", href: "/e?tab=org", label: "Organisation" },
        ]}
      />,
    );

    expect(container.firstElementChild?.tagName).toBe("NAV");
    expect(container.firstElementChild?.className).not.toContain("sticky");
  });

  it("rendert Button-Tabs für clientseitige Umschalter", () => {
    const onSelect = vi.fn();
    render(
      <StickySectionAnchorNav
        sticky={false}
        ariaLabel="Dateiablage"
        activeId="personal"
        onAnchorClick={(_event, id) => onSelect(id)}
        anchors={[
          { id: "personal", label: "Persönlich" },
          { id: "company", label: "Unternehmen" },
        ]}
      />,
    );

    const personal = screen.getByRole("button", { name: "Persönlich" });
    expect(personal.getAttribute("aria-current")).toBe("true");
    personal.click();
    expect(onSelect).toHaveBeenCalledWith("personal");
  });
});
