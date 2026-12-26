/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { LinkPickerPopover } from "@/components/ui/link-picker-popover";

function Harness({
  onSelectResult = vi.fn(),
}: {
  onSelectResult?: (id: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const [typeValue, setTypeValue] = useState("customer");
  const [query, setQuery] = useState("");
  return (
    <LinkPickerPopover
      open={open}
      onOpenChange={setOpen}
      triggerLabel="+ Verknüpfen mit…"
      typeAriaLabel="Typ"
      typeValue={typeValue}
      onTypeChange={setTypeValue}
      typeOptions={[
        { value: "customer", label: "Kunde" },
        { value: "project", label: "Projekt" },
      ]}
      query={query}
      onQueryChange={setQuery}
      searchPlaceholder="Suchen…"
      results={[{ id: "c1", label: "Acme GmbH", secondary: "K-12" }]}
      onSelectResult={onSelectResult}
      emptyLabel="Keine Einträge gefunden"
      filterAriaLabel="Ordner"
      filterValue=""
      onFilterChange={() => undefined}
      filterOptions={[
        { value: "", label: "Alle Ordner" },
        { value: "f9", label: "Archiv" },
      ]}
    />
  );
}

describe("LinkPickerPopover", () => {
  it("zeigt übersetzte Typ-Labels statt Rohwerte und ein natives Suchfeld", () => {
    render(<Harness />);

    const typeSelect = screen.getByRole("combobox", { name: "Typ" }) as HTMLSelectElement;
    expect(typeSelect.value).toBe("customer");
    expect(screen.getByRole("option", { name: "Kunde" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Projekt" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "customer" })).toBeNull();
    expect(document.querySelector('[data-slot="select-trigger"]')).toBeNull();
    expect(document.querySelector('[data-slot="command-input"]')).toBeNull();
    expect(document.querySelector('[data-slot="input-group"]')).toBeNull();

    const search = screen.getByRole("searchbox", { name: "Suchen…" }) as HTMLInputElement;
    fireEvent.change(search, { target: { value: "ac" } });
    expect(search.value).toBe("ac");
    expect(search.className).toMatch(/\bh-9\b/);
    expect(search.className).toMatch(/\bmin-h-9\b/);
    expect(search.className).toMatch(/\bshrink-0\b/);
    expect(search.className).toMatch(/\bappearance-none\b/);
    expect(search.className).toMatch(/\bpy-1\b/);
    expect(search.className).toMatch(/\bleading-5\b/);
    expect(search.className).not.toMatch(/\bleading-none\b/);
    expect(search.className).toMatch(/webkit-search-decoration/);
    expect(typeSelect.className).toMatch(/\bh-9\b/);
    expect(typeSelect.className).toMatch(/\bmin-h-9\b/);
    expect(search.parentElement?.className ?? "").toContain("w-96");

    const folderSelect = screen.getByRole("combobox", { name: "Ordner" }) as HTMLSelectElement;
    expect(folderSelect).toBeTruthy();
    expect(screen.getByRole("option", { name: "Alle Ordner" })).toBeTruthy();
    expect(typeSelect.compareDocumentPosition(folderSelect) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(folderSelect.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("nutzt einen zentrierten Shell-Anker und deckenden Hintergrund ohne sichtbaren Trigger", () => {
    const { container } = render(
      <LinkPickerPopover
        open
        onOpenChange={() => {}}
        triggerLabel="Verknüpfen"
        hideTrigger
        typeAriaLabel="Typ"
        typeValue="folder"
        onTypeChange={() => {}}
        typeOptions={[{ value: "folder", label: "Ordner" }]}
        query=""
        onQueryChange={() => {}}
        searchPlaceholder="Suchen…"
        results={[]}
        onSelectResult={() => {}}
        emptyLabel="Keine"
      />,
    );

    expect(container.querySelector('[class*="left-1/2"]')).toBeTruthy();
    expect(container.querySelector("button.sr-only")).toBeTruthy();
    const content = document.querySelector('[data-slot="popover-content"]');
    expect(content?.className ?? "").toContain("bg-[var(--shell-main-bg)]");
  });

  it("kann den Trigger in der normalen sm-Größe rendern", () => {
    render(
      <LinkPickerPopover
        open={false}
        onOpenChange={() => {}}
        triggerLabel="Verknüpfen"
        triggerSize="sm"
        typeAriaLabel="Typ"
        typeValue="note"
        onTypeChange={() => {}}
        typeOptions={[{ value: "note", label: "Notiz" }]}
        query=""
        onQueryChange={() => {}}
        searchPlaceholder="Suchen…"
        results={[]}
        onSelectResult={() => {}}
        emptyLabel="Keine"
      />,
    );
    const trigger = screen.getByRole("button", { name: "Verknüpfen" });
    expect(trigger.className).not.toContain("h-6");
    expect(trigger.className).toContain("h-7");
  });

  it("kann den Trigger auf Input-Höhe h-8 rendern", () => {
    render(
      <LinkPickerPopover
        open={false}
        onOpenChange={() => {}}
        triggerLabel="Verknüpfen"
        triggerSize="default"
        typeAriaLabel="Typ"
        typeValue="note"
        onTypeChange={() => {}}
        typeOptions={[{ value: "note", label: "Notiz" }]}
        query=""
        onQueryChange={() => {}}
        searchPlaceholder="Suchen…"
        results={[]}
        onSelectResult={() => {}}
        emptyLabel="Keine"
      />,
    );
    const trigger = screen.getByRole("button", { name: "Verknüpfen" });
    expect(trigger.className).toContain("h-8");
    expect(trigger.className).not.toContain("h-6");
  });

  it("wählt einen Treffer aus der nativen Liste", () => {
    const onSelectResult = vi.fn();
    render(<Harness onSelectResult={onSelectResult} />);

    fireEvent.click(screen.getByRole("button", { name: /Acme GmbH/ }));
    expect(onSelectResult).toHaveBeenCalledWith("c1");
  });
});
