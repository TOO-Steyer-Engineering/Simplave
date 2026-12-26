/** @vitest-environment jsdom */

import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AreaCreateProvider, useAreaCreate, useRegisterAreaCreateActions } from "../AreaCreateContext";
import { ShellCreateMenu } from "../ShellCreateMenu";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/inventory/articles",
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => (key === "common.create" ? "Erstellen" : key),
}));

function ActiveProbe() {
  const { activeActionId } = useAreaCreate();
  return <div data-testid="active">{activeActionId ?? ""}</div>;
}

describe("ShellCreateMenu", () => {
  it("zeigt Erstellen und öffnet Action per Klick", () => {
    render(
      <AreaCreateProvider grantedPermissions={["inventory.write"]}>
        <ShellCreateMenu />
        <ActiveProbe />
      </AreaCreateProvider>,
    );
    expect(screen.getByRole("button", { name: /Erstellen/i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Erstellen/i }));
    fireEvent.click(screen.getByRole("button", { name: "inventory.createArticle" }));
    expect(screen.getByTestId("active").textContent).toBe("lager.article");
  });

  it("blendet bereichsfremde Finanzen-Aktionen auf Lager aus", () => {
    render(
      <AreaCreateProvider grantedPermissions={["finance.write", "inventory.write"]}>
        <ShellCreateMenu />
      </AreaCreateProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Erstellen/i }));
    expect(screen.queryByRole("button", { name: "financeInvoices.newInvoice" })).toBeNull();
    expect(screen.getByRole("button", { name: "inventory.createArticle" })).toBeTruthy();
  });

  it("rendert nichts ohne Permissions im Lager", () => {
    const { container } = render(
      <AreaCreateProvider grantedPermissions={[]}>
        <ShellCreateMenu />
      </AreaCreateProvider>,
    );
    expect(container.querySelector("[data-shell-create-menu]")).toBeNull();
  });

  it("nimmt page-lokale Extra-Actions ins Erstellen-Menü", () => {
    const extra = [
      {
        id: "projekte.note",
        areaKey: "projekte" as const,
        labelKey: "notes.links.panelTitle",
        permissionAnyOf: [] as const,
      },
    ];
    function ExtraNoteAction() {
      useRegisterAreaCreateActions(extra);
      return null;
    }

    render(
      <AreaCreateProvider grantedPermissions={["inventory.write"]}>
        <ExtraNoteAction />
        <ShellCreateMenu />
      </AreaCreateProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Erstellen/i }));
    expect(screen.getByRole("button", { name: "notes.links.panelTitle" })).toBeTruthy();
  });

  it("passt stilistisch zur Shell-Tabbar ohne Default-Kante und -Fläche", () => {
    render(
      <AreaCreateProvider grantedPermissions={["inventory.write"]}>
        <ShellCreateMenu />
      </AreaCreateProvider>,
    );
    const trigger = screen.getByRole("button", { name: /Erstellen/i });
    expect(trigger.className).toMatch(/\bborder-transparent\b/);
    expect(trigger.className).toMatch(/\bbg-transparent\b/);
    expect(trigger.className).toMatch(/\btext-foreground\b/);
    expect(trigger.className).not.toMatch(/\bbg-primary\b/);
    expect(trigger.className).toMatch(/\brounded-lg\b/);
    expect(trigger.className).toMatch(/\btext-sm\b/);
    expect(trigger.className).toMatch(/\bfont-medium\b/);
    expect(trigger.className).toMatch(/\bpx-2\.5\b/);
    expect(trigger.className).toMatch(/\bh-8\b/);
    expect(trigger.className).toContain("group-data-[nav-density=compact]/sidebar-wrapper:w-8");
    expect(trigger.className).toContain("group-data-[nav-density=compact]/sidebar-wrapper:[&>svg:last-of-type]:hidden");
  });

  it("bleibt im Header schmal und dehnt sich nicht", () => {
    render(
      <AreaCreateProvider grantedPermissions={["inventory.write"]}>
        <ShellCreateMenu variant="header" />
      </AreaCreateProvider>,
    );
    const trigger = screen.getByRole("button", { name: /Erstellen/i });
    expect(trigger.className).toMatch(/\bw-auto\b/);
    expect(trigger.className).not.toMatch(/\bw-full\b/);
    expect(trigger.closest("[data-shell-create-menu]")?.getAttribute("data-variant")).toBe("header");
  });

  it("hat im Header dieselbe 36px-Höhe wie Module und Projekte", () => {
    render(
      <AreaCreateProvider grantedPermissions={["inventory.write"]}>
        <ShellCreateMenu variant="header" />
      </AreaCreateProvider>,
    );
    const trigger = screen.getByRole("button", { name: /Erstellen/i });
    expect(trigger.className).toMatch(/\bh-9\b/);
    expect(trigger.className).not.toMatch(/\bh-7\b/);
    expect(trigger.className).not.toMatch(/\bmin-h-7\b/);
    expect(trigger.className).not.toMatch(/\bmax-h-7\b/);
  });

  it("hat in der Fußleiste keinen Chevron am Erstellen-Knopf", () => {
    render(
      <AreaCreateProvider grantedPermissions={["inventory.write"]}>
        <ShellCreateMenu variant="tab" />
      </AreaCreateProvider>,
    );
    const trigger = screen.getByRole("button", { name: /nav.simplave.create|Erstellen/i });
    expect(trigger.querySelector(".lucide-chevron-down")).toBeNull();
  });

  it("füllt Action-Einträge die volle Menübreite für Hover", () => {
    render(
      <AreaCreateProvider grantedPermissions={["inventory.write"]}>
        <ShellCreateMenu />
      </AreaCreateProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Erstellen/i }));
    const action = screen.getByRole("button", { name: "inventory.createArticle" });
    expect(action.className).toMatch(/\bw-full\b/);
  });
});
