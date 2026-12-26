/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { CompactPagesMenu } from "@/components/nav/CompactPagesMenu";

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
  usePathname: () => "/company/profile",
}));

import { StickySectionAnchorNav } from "@/components/ui/sticky-section-anchor-nav";

describe("StickySectionAnchorNav chrome", () => {
  it("zeichnet die Cluster-Tabbar-Kante in Shell-Strong", () => {
    const { container } = render(
      <StickySectionAnchorNav
        ariaLabel="Unternehmen"
        activeId="/company/profile"
        anchors={[{ id: "/company/profile", href: "/company/profile", label: "Unternehmensprofil" }]}
      />,
    );
    const nav = container.querySelector("nav");
    expect(nav?.className).toContain("border-[color:var(--shell-border-strong)]");
  });

  it("legt auf Desktop eine gleitende Aktiv-Pille hinter die Tabs", () => {
    const { container } = render(
      <StickySectionAnchorNav
        ariaLabel="Allgemein"
        activeId="/settings/app/design"
        anchors={[
          { id: "/settings/app/locale", href: "/settings/app/locale", label: "Sprache" },
          { id: "/settings/app/design", href: "/settings/app/design", label: "Design" },
        ]}
      />,
    );
    const nav = container.querySelector("nav");
    const indicator = nav?.querySelector("[data-slot=sliding-tab-indicator]");
    expect(nav?.className).toContain("relative");
    expect(indicator).toBeTruthy();
    expect(indicator?.className).toContain("hidden");
    expect(indicator?.className).toContain("md:block");
    expect(container.querySelector('[aria-current="page"]')?.className).toContain(
      "md:bg-transparent",
    );
  });

  it("setzt leading vor die Anker", () => {
    const { container } = render(
      <StickySectionAnchorNav
        ariaLabel="Rechtliches"
        activeId="about"
        leading={<span data-slot="pages-leading">Seiten</span>}
        anchors={[{ id: "about", label: "Über" }]}
      />,
    );
    const nav = container.querySelector("nav");
    const firstContent = nav?.querySelector("[data-slot=pages-leading]");
    expect(firstContent).toBeTruthy();
    expect(nav?.textContent).toMatch(/^Seiten/);
  });

  it("trennt eingebettete Seiten-Pills von bestehenden Ankern", () => {
    const { container } = render(
      <I18nProvider locale="de" messages={de}>
        <StickySectionAnchorNav
          ariaLabel="Allgemein"
          activeId="/settings/app/locale"
          leading={
            <CompactPagesMenu
              embedded
              group={{
                parentHref: "/settings",
                currentHref: "/settings/app/locale",
                siblings: [
                  { href: "/settings/app/locale", label: "Allgemein" },
                  { href: "/settings/access", label: "Zugriff" },
                ],
              }}
            />
          }
          anchors={[
            { id: "/settings/app/locale", href: "/settings/app/locale", label: "Sprache, Region & Formate" },
          ]}
        />
      </I18nProvider>,
    );
    const nav = container.querySelector("nav");
    const separator = nav?.querySelector("[data-slot=pages-separator]");
    const cluster = screen.getByRole("link", { name: "Sprache, Region & Formate" });
    expect(separator).toBeTruthy();
    expect(separator!.compareDocumentPosition(cluster)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
