/** @vitest-environment jsdom */

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  EasyWorkflowEditorDialog,
  emptyEasyWorkflowEditor,
} from "@/app/(main)/settings/integrations/automations/EasyWorkflowEditorDialog";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

describe("EasyWorkflowEditorDialog chrome", () => {
  it("öffnet als Form-Modal und füllt die Rest-Höhe mit der Beschreibung", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <EasyWorkflowEditorDialog
          open
          onOpenChange={() => {}}
          editor={emptyEasyWorkflowEditor()}
          onEditorChange={() => {}}
          tenants={[{ id: "t1", name: "DEMOCompany" }]}
          busy={false}
          onSave={() => {}}
        />
      </I18nProvider>,
    );

    expect(document.querySelector(".form-dialog-shell")).toBeTruthy();
    expect(document.querySelector('[data-slot="sheet-content"]')).toBeNull();
    expect(screen.getByRole("heading", { name: de.automations.easy.createTitle })).toBeTruthy();

    const name = document.getElementById("easy-workflow-name");
    const description = document.getElementById("easy-workflow-description");
    expect(name?.closest("label")?.className).toMatch(/lg:col-span-2/);
    expect(name?.className).toContain("border-[color:var(--shell-border-strong)]");
    expect(description?.tagName).toBe("TEXTAREA");
    expect(description?.className).toMatch(/field-sizing-fixed/);
    expect(description?.className).not.toMatch(/max-h-28/);
    expect(description?.className).toMatch(/flex-1/);
    const fillSlot = description?.closest("label");
    expect(fillSlot?.className).toMatch(/\bflex-1\b/);
    expect(fillSlot?.parentElement?.className).toMatch(/\bflex-1\b/);
  });
});

describe("EasyWorkflowsSection editor chrome", () => {
  it("lässt die Liste stehen und öffnet den Editor als Modal", () => {
    const src = readFileSync(
      join(process.cwd(), "src/app/(main)/settings/integrations/automations/EasyWorkflowsSection.tsx"),
      "utf8",
    );
    expect(src).toContain("EasyWorkflowEditorDialog");
    expect(src).not.toMatch(/if \(editor\) \{\s*return/);
  });
});
