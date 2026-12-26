/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GlobalSearchField } from "../GlobalSearchField";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

const push = vi.fn();
let pathname = "/dashboard";
let currentSearch = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(currentSearch),
}));

const fetchGlobalSearch = vi.fn();
const fetchGlobalSearchSuggestions = vi.fn();
vi.mock("@/lib/search/global-search-client", () => ({
  fetchGlobalSearch: (...a: unknown[]) => fetchGlobalSearch(...a),
  fetchGlobalSearchSuggestions: (...a: unknown[]) => fetchGlobalSearchSuggestions(...a),
}));

const translate = (key: string) => key;
vi.mock("@/i18n/useT", () => ({
  useT: () => translate,
}));

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { error: vi.fn() },
}));

const isMobileMock = vi.fn(() => false);
vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => isMobileMock(),
}));

function documentOrder(earlier: Element, later: Element) {
  return Boolean(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING);
}

describe("GlobalSearchField", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isMobileMock.mockReturnValue(false);
    pathname = "/dashboard";
    currentSearch = "";
    fetchGlobalSearchSuggestions.mockResolvedValue({
      ok: true,
      groups: [
        {
          kind: "project",
          items: [
            {
              entityId: "p0",
              title: "Vorschlag Projekt",
              subtitle: "P-0",
              href: "/dashboard/projects/p0",
            },
          ],
        },
      ],
    });
    fetchGlobalSearch.mockResolvedValue({
      ok: true,
      groups: [
        {
          kind: "project",
          items: [
            {
              entityId: "p1",
              title: "Alpha Bau",
              subtitle: "P-1",
              href: "/dashboard/projects/p1",
            },
          ],
        },
      ],
    });
  });

  it("setzt borderlosen, transparenten Desktop-Trigger", () => {
    render(<GlobalSearchField />);
    const trigger = screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" });
    expect(trigger.className).toContain("border-transparent");
    expect(trigger.className).toContain("bg-transparent");
    expect(trigger.className).toContain("shell-text-secondary");
    expect(trigger.className).not.toContain("shell-border-strong");
    expect(trigger.className).not.toContain("bg-background");
    expect(trigger.className).not.toContain("text-muted-foreground");
  });

  it("zeigt Vorschläge beim Öffnen und sucht nach Debounce", async () => {
    render(<GlobalSearchField />);
    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));
    expect(await screen.findByText("Vorschlag Projekt")).toBeTruthy();
    const input = screen.getByRole("textbox", { name: "shell.globalSearch.ariaLabel" });
    fireEvent.change(input, { target: { value: "al" } });
    await waitFor(() =>
      expect(fetchGlobalSearch).toHaveBeenCalledWith("al", undefined, expect.any(AbortSignal), null),
    );
    expect(await screen.findByText("Alpha Bau")).toBeTruthy();
    fireEvent.click(screen.getByText("Alpha Bau"));
    expect(push).toHaveBeenCalledWith("/dashboard/projects/p1");
  });

  it("bietet einen Schließen-Knopf im Suchdialog", async () => {
    render(<GlobalSearchField />);
    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));
    expect(await screen.findByRole("button", { name: "common.close" })).toBeTruthy();
  });

  it("rendert Treffer im Dialog-Overlay außerhalb des Shell-Insets", async () => {
    render(
      <div data-shell-inset className="relative z-20 overflow-hidden">
        <GlobalSearchField />
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));
    const hit = await screen.findByText("Vorschlag Projekt");
    expect(hit.closest("[data-shell-inset]")).toBeNull();
    expect(hit.closest("[data-slot=dialog-content]")).not.toBeNull();
  });

  it("aktiviert auf der Leads-Liste den Leads-Chip zuerst", async () => {
    pathname = "/dashboard/crm/leads";
    render(<GlobalSearchField />);

    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));

    const leadsChip = await screen.findByRole("button", {
      name: "shell.globalSearch.kinds.lead",
      pressed: true,
    });
    expect(leadsChip.parentElement?.firstElementChild).toBe(leadsChip);
  });

  it("aktiviert auf dem Vertrieb-Hub den Angebote-Chip bei tab=offers", async () => {
    pathname = "/dashboard/finance/sales";
    currentSearch = "tab=offers";
    render(<GlobalSearchField />);

    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));

    const offersChip = await screen.findByRole("button", {
      name: "shell.globalSearch.kinds.offer",
      pressed: true,
    });
    expect(offersChip.parentElement?.firstElementChild).toBe(offersChip);
    await waitFor(() =>
      expect(fetchGlobalSearchSuggestions).toHaveBeenCalledWith(["offer"], expect.any(AbortSignal), null),
    );
  });

  it("zeigt nur von der Suggestions-API erlaubte Kind-Chips", async () => {
    fetchGlobalSearchSuggestions.mockResolvedValueOnce({
      ok: true,
      groups: [],
      allowedKinds: ["project"],
    });
    render(<GlobalSearchField />);

    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));
    expect(
      await screen.findByRole("button", { name: "shell.globalSearch.kinds.project" }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "shell.globalSearch.kinds.vendor" }),
      ).toBeNull(),
    );
  });

  it("öffnet die aktive Liste mit dem Suchparameter", async () => {
    pathname = "/dashboard/crm/leads";
    render(<GlobalSearchField />);

    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));
    fireEvent.change(screen.getByRole("textbox", { name: "shell.globalSearch.ariaLabel" }), {
      target: { value: "ab" },
    });
    fireEvent.click(
      await screen.findByRole("button", { name: "shell.globalSearch.showInList" }),
    );

    expect(push).toHaveBeenCalledWith("/dashboard/crm/leads?q=ab");
  });

  it("öffnet die aktive Liste auch per Enter", () => {
    pathname = "/dashboard/crm/leads";
    render(<GlobalSearchField />);

    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));
    const input = screen.getByRole("textbox", { name: "shell.globalSearch.ariaLabel" });
    fireEvent.change(input, { target: { value: "alpha bau" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(push).toHaveBeenCalledWith("/dashboard/crm/leads?q=alpha%20bau");
  });

  it("zeigt im Diese-Liste-Kontext nur den Hinweis statt Index-Treffern", async () => {
    pathname = "/dashboard/finance/budget-vs-actual";
    render(<GlobalSearchField />);

    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));
    expect(
      screen.getByRole("button", { name: "shell.globalSearch.thisList", pressed: true }),
    ).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox", { name: "shell.globalSearch.ariaLabel" }), {
      target: { value: "ab" },
    });

    expect(await screen.findByText("shell.globalSearch.thisListHint")).toBeTruthy();
    expect(fetchGlobalSearch).not.toHaveBeenCalled();
  });

  it("lässt den Diese-Liste-Chip abwählen und durchsucht dann alle erlaubten Kinds", async () => {
    pathname = "/dashboard/finance/budget-vs-actual";
    render(<GlobalSearchField />);

    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));
    fireEvent.click(
      await screen.findByRole("button", {
        name: "shell.globalSearch.thisList",
        pressed: true,
      }),
    );
    expect(
      screen.getByRole("button", {
        name: "shell.globalSearch.thisList",
        pressed: false,
      }),
    ).toBeTruthy();

    fireEvent.change(screen.getByRole("textbox", { name: "shell.globalSearch.ariaLabel" }), {
      target: { value: "ab" },
    });
    await waitFor(() =>
      expect(fetchGlobalSearch).toHaveBeenCalledWith("ab", undefined, expect.any(AbortSignal), null),
    );
  });

  it("behält beim Anzeigen in dieser Liste bestehende Query-Parameter", async () => {
    pathname = "/dashboard/finance/budget-vs-actual";
    currentSearch = "tab=details&sort=desc";
    render(<GlobalSearchField />);

    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));
    fireEvent.change(screen.getByRole("textbox", { name: "shell.globalSearch.ariaLabel" }), {
      target: { value: "alpha bau" },
    });
    fireEvent.click(
      await screen.findByRole("button", { name: "shell.globalSearch.showInList" }),
    );

    expect(push).toHaveBeenCalledWith(
      "/dashboard/finance/budget-vs-actual?tab=details&sort=desc&q=alpha%20bau",
    );
  });

  it("im Projekt sendet projectId und zeigt Dieses Projekt", async () => {
    pathname = "/dashboard/projects/11111111-1111-4111-8111-111111111111";
    fetchGlobalSearchSuggestions.mockResolvedValue({
      ok: true,
      groups: [],
      allowedKinds: ["project", "task", "wiki_note", "file"],
    });
    render(<GlobalSearchField />);
    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabelInProject" }));
    await waitFor(() => {
      expect(fetchGlobalSearchSuggestions).toHaveBeenCalledWith(
        undefined,
        expect.anything(),
        "11111111-1111-4111-8111-111111111111",
      );
    });
    expect(
      screen.getByRole("button", { name: "shell.globalSearch.thisProject", pressed: true }),
    ).toBeTruthy();
  });

  it("blendet überlaufende Kind-Chips per Fade-Overlay und klappt sie per Button auf", async () => {
    const scrollDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollHeight");
    const clientDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight");
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
      configurable: true,
      get() {
        if ((this as HTMLElement).dataset.slot === "global-search-kind-chips") return 186;
        return scrollDesc?.get?.call(this) ?? 0;
      },
    });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", {
      configurable: true,
      get() {
        if ((this as HTMLElement).dataset.slot === "global-search-kind-chips") return 62;
        return clientDesc?.get?.call(this) ?? 0;
      },
    });

    try {
      render(<GlobalSearchField />);
      fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));
      const chips = await screen.findByTestId("global-search-kind-chips");
      expect(chips.className).not.toContain("overflow-hidden");
      const fade = await screen.findByTestId("global-search-kind-chips-fade");
      expect(fade.getAttribute("aria-hidden")).toBe("true");
      expect(fade.className).toMatch(/mask-image|gradient/);

      const expand = await screen.findByRole("button", {
        name: "shell.globalSearch.kindsExpand",
      });
      expect(expand.getAttribute("aria-expanded")).toBe("false");
      fireEvent.click(expand);
      expect(screen.queryByTestId("global-search-kind-chips-fade")).toBeNull();
      expect(
        screen.getByRole("button", { name: "shell.globalSearch.kindsCollapse" }).getAttribute(
          "aria-expanded",
        ),
      ).toBe("true");
    } finally {
      if (scrollDesc) Object.defineProperty(HTMLElement.prototype, "scrollHeight", scrollDesc);
      else delete (HTMLElement.prototype as { scrollHeight?: unknown }).scrollHeight;
      if (clientDesc) Object.defineProperty(HTMLElement.prototype, "clientHeight", clientDesc);
      else delete (HTMLElement.prototype as { clientHeight?: unknown }).clientHeight;
    }
  });

  it("hält auf Desktop das Suchfeld über den Treffern", async () => {
    render(<GlobalSearchField />);
    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));
    const input = await screen.findByRole("textbox", { name: "shell.globalSearch.ariaLabel" });
    const list = document.querySelector('[data-slot="command-list"]');
    expect(list).toBeTruthy();
    expect(documentOrder(input, list!)).toBe(true);
  });

  it("legt auf Mobil Suchfeld unten und Treffer oben wie Chat/Atlas", async () => {
    isMobileMock.mockReturnValue(true);
    render(<GlobalSearchField />);
    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));

    const input = await screen.findByRole("textbox", { name: "shell.globalSearch.ariaLabel" });
    const list = document.querySelector('[data-slot="command-list"]');
    const chips = await screen.findByTestId("global-search-kind-chips");
    const composer = document.querySelector('[data-slot="global-search-composer"]');
    const suggestion = await screen.findByText("Vorschlag Projekt");

    expect(list).toBeTruthy();
    expect(composer).toBeTruthy();
    expect(documentOrder(chips, list!)).toBe(true);
    expect(documentOrder(list!, input)).toBe(true);
    expect(documentOrder(suggestion, input)).toBe(true);
    expect(documentOrder(chips, input)).toBe(true);
    expect(composer!.contains(input)).toBe(true);
    expect(composer!.className).toContain("rounded-[5px]");
    expect(composer!.className).toContain("shadow-sm");
    expect(composer!.className).toContain("gap-2");
    expect(input.className).toContain("min-h-10");
    expect(screen.getByRole("dialog").className).toContain("shell-main-bg");
  });

  it("hält auf Mobil die Tastatur zu, bis das Suchfeld angetippt wird", async () => {
    isMobileMock.mockReturnValue(true);
    render(<GlobalSearchField />);
    fireEvent.click(screen.getByRole("button", { name: "shell.globalSearch.ariaLabel" }));
    const input = (await screen.findByRole("textbox", {
      name: "shell.globalSearch.ariaLabel",
    })) as HTMLInputElement;
    expect(input.readOnly).toBe(true);
    expect(input.inputMode).toBe("none");
    fireEvent.pointerDown(input);
    await waitFor(() => {
      expect(input.readOnly).toBe(false);
      expect(input.inputMode).toBe("search");
    });
  });

  it("öffnet den Dialog über das globale Such-Event", async () => {
    const { OPEN_GLOBAL_SEARCH_EVENT } = await import(
      "@/lib/notifications/live-notification-diff"
    );
    render(<GlobalSearchField hideTrigger />);
    expect(screen.queryByRole("textbox", { name: "shell.globalSearch.ariaLabel" })).toBeNull();
    window.dispatchEvent(new Event(OPEN_GLOBAL_SEARCH_EVENT));
    expect(await screen.findByRole("textbox", { name: "shell.globalSearch.ariaLabel" })).toBeTruthy();
  });
});
