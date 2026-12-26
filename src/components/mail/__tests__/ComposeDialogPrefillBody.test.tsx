/** @vitest-environment jsdom */

import { describe, expect, it, vi, beforeAll, beforeEach, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import React from "react";

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
});

/**
 * Regressionstest: Der KI-Entwurf landete nicht im Composer-Body.
 *
 * Ursache: `useEditor` wird mit `immediatelyRender: false` erzeugt (nötig für
 * SSR), liefert beim ersten Render also `null`. Der Prefill-Effect lief genau
 * dann, `editor?.commands.setContent(...)` verpuffte still durch das Optional
 * Chaining — und weil `editor` nicht in der Dependency-Liste stand, lief der
 * Effect nach Entstehen des Editors nie erneut. Betreff und Empfänger sind
 * normale State-Setter und waren deshalb korrekt gefüllt.
 */

let editorHtml = "";
const setContent = vi.fn((html: string) => {
  editorHtml = html;
});
const editorMock = {
  commands: { setContent },
  getHTML: () => editorHtml,
  getText: () => "",
  chain: () => ({ focus: () => ({ toggleBold: () => ({ run: () => {} }) }) }),
  isActive: () => false,
};

// Modelliert `useEditor` mit `immediatelyRender: false` wie das echte tiptap:
// erster Render liefert null, danach erzeugt ein Effect den Editor und loest
// damit ein Re-Render aus.
vi.mock("@tiptap/react", async () => {
  const react = await import("react");
  return {
    useEditor: () => {
      const [ed, setEd] = react.useState<typeof editorMock | null>(null);
      react.useEffect(() => {
        setEd(editorMock);
      }, []);
      return ed;
    },
    EditorContent: () => react.createElement("div", { "data-testid": "editor-content" }),
  };
});

vi.mock("@tiptap/starter-kit", () => ({ default: { configure: () => ({}) } }));
vi.mock("@tiptap/extension-link", () => ({ default: { configure: () => ({}) } }));
vi.mock("@tiptap/extension-placeholder", () => ({ default: { configure: () => ({}) } }));
vi.mock("@tiptap/extension-image", () => ({ default: { configure: () => ({}) } }));
vi.mock("@tiptap/extension-table", () => ({ TableKit: { configure: () => ({}) } }));

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({ t: (key: string) => key, locale: "de" }),
}));

vi.mock("@/components/mail/RecipientInput", () => ({
  RecipientInput: () => React.createElement("div"),
}));

const BODY_HTML = "<p>Sehr geehrte Damen und Herren,</p><p>hiermit erinnern wir Sie …</p>";

/** Signatur-Endpunkt mit fester Antwort belegen. */
function mockSignature(html: string) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify({ html, text: "", enabled: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    ),
  );
}

async function renderDialog(prefill: Record<string, unknown>) {
  const { ComposeDialog } = await import("@/components/mail/ComposeDialog");
  return render(
    React.createElement(ComposeDialog, {
      open: true,
      onOpenChange: () => {},
      accounts: [{ id: "acc-1", status: "active", email_address: "a@b.test", use_role: "owner" }] as never,
      prefill: prefill as never,
      onSent: () => {},
    }),
  );
}

const selectOnValueChangeRef: { current: ((value: string) => void) | null } = { current: null };

vi.mock("@/components/ui/select", async () => {
  const actual = await vi.importActual<typeof import("@/components/ui/select")>("@/components/ui/select");
  const React = await import("react");
  const Select = ({
    onValueChange,
    ...props
  }: React.ComponentProps<typeof actual.Select>) => {
    selectOnValueChangeRef.current = onValueChange as ((value: string) => void) | undefined ?? null;
    return React.createElement(actual.Select, { onValueChange, ...props });
  };
  return { ...actual, Select };
});

describe("ComposeDialog — Prefill-Body", () => {
  beforeEach(() => {
    editorHtml = "";
    setContent.mockClear();
    mockSignature("");
  });

  it("schreibt den Entwurfs-Body auch dann in den Editor, wenn dieser beim ersten Render noch null war", async () => {
    await renderDialog({
      to: [{ address: "office@kunde.example", name: null }],
      subject: "Zahlungserinnerung Rechnung RE-2026-0029",
      bodyHtml: BODY_HTML,
      bodyText: "Sehr geehrte Damen und Herren,",
    });

    await vi.waitFor(() => expect(setContent).toHaveBeenCalled());
    expect(String(setContent.mock.calls.at(-1)?.[0])).toContain("hiermit erinnern wir Sie");
  });
});

const COMPOSE_ACCOUNTS = [
  { id: "acc-1", status: "active", email_address: "a@b.test", kind: "personal", display_name: "Max", use_role: "owner" },
  { id: "acc-office", status: "active", email_address: "office@b.test", kind: "shared", display_name: "Office", use_role: "member" },
] as never;

async function switchComposeFromToOffice() {
  await vi.waitFor(() => expect(selectOnValueChangeRef.current).toBeTruthy());
  selectOnValueChangeRef.current?.("acc-office");
}

async function renderDialogWithAccounts(
  prefill: Record<string, unknown>,
  accounts: typeof COMPOSE_ACCOUNTS = [{ id: "acc-1", status: "active", email_address: "a@b.test", use_role: "owner" }] as never,
) {
  const { ComposeDialog } = await import("@/components/mail/ComposeDialog");
  return render(
    React.createElement(ComposeDialog, {
      open: true,
      onOpenChange: () => {},
      accounts,
      prefill: prefill as never,
      onSent: () => {},
    }),
  );
}

describe("ComposeDialog — Signatur", () => {
  beforeEach(() => {
    cleanup();
    editorHtml = "";
    setContent.mockClear();
    selectOnValueChangeRef.current = null;
  });

  afterEach(() => {
    cleanup();
    document.querySelectorAll('[data-slot="select-content"]').forEach((el) => el.remove());
    vi.unstubAllGlobals();
  });

  it("setzt die Signatur nach dem Body und vor dem Zitat", async () => {
    mockSignature('<div data-erp-signature="1"><p>Sandra Hoffmann</p></div>');
    await renderDialog({
      to: [{ address: "x@y.test", name: null }],
      subject: "Test",
      bodyHtml: "<p>Textkoerper</p>",
      quotedHtml: "<blockquote>Zitat</blockquote>",
    });

    // Der Prefill wird sofort geschrieben, die Signatur erst nach Eintreffen
    // nachgetragen — deshalb gezielt auf den zweiten Schreibvorgang warten.
    await vi.waitFor(() =>
      expect(String(setContent.mock.calls.at(-1)?.[0])).toContain("Sandra Hoffmann"),
    );
    const content = String(setContent.mock.calls.at(-1)?.[0]);
    expect(content.indexOf("Textkoerper")).toBeLessThan(content.indexOf("Sandra Hoffmann"));
    expect(content.indexOf("Sandra Hoffmann")).toBeLessThan(content.indexOf("Zitat"));
  });

  it("fuegt keine zweite Signatur ein, wenn der Prefill schon eine traegt", async () => {
    mockSignature('<div data-erp-signature="1"><p>Sandra Hoffmann</p></div>');
    await renderDialog({
      to: [{ address: "x@y.test", name: null }],
      subject: "Test",
      bodyHtml: '<p>Text</p><div data-erp-signature="1"><p>Schon da</p></div>',
    });

    await vi.waitFor(() => expect(setContent).toHaveBeenCalled());
    await vi.waitFor(() => {
      const content = String(setContent.mock.calls.at(-1)?.[0]);
      expect(content).toContain("Schon da");
      expect(content).not.toContain("Sandra Hoffmann");
    });
    const content = String(setContent.mock.calls.at(-1)?.[0]);
    expect(content.match(/data-erp-signature/g) ?? []).toHaveLength(1);
  });

  // Regression: der Prefill wartete auf die Signatur. Bei kalt kompilierter
  // Route stand der Composer sekundenlang ohne Empfaenger, Betreff und Text da.
  it("zeigt den Entwurf sofort, auch wenn die Signatur-Anfrage haengt", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})), // loest nie auf
    );
    await renderDialog({
      to: [{ address: "x@y.test", name: null }],
      subject: "Test",
      bodyHtml: "<p>Textkoerper</p>",
    });

    await vi.waitFor(() => expect(setContent).toHaveBeenCalled());
    expect(String(setContent.mock.calls.at(-1)?.[0])).toContain("Textkoerper");
  });

  // Eine fehlende Signatur darf den Composer nie blockieren.
  it("oeffnet ohne Signatur, wenn der Endpunkt scheitert", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("boom", { status: 500 })),
    );
    await renderDialog({
      to: [{ address: "x@y.test", name: null }],
      subject: "Test",
      bodyHtml: "<p>Textkoerper</p>",
    });

    await vi.waitFor(() => expect(setContent).toHaveBeenCalled());
    expect(String(setContent.mock.calls.at(-1)?.[0])).toContain("Textkoerper");
  });

  it("fragt die Signatur mit accountId des Prefills ab", async () => {
    mockSignature('<div data-erp-signature="1"><p>Max</p></div>');
    await renderDialog({
      accountId: "acc-1",
      to: [{ address: "x@y.test", name: null }],
      subject: "Test",
      bodyHtml: "<p>Text</p>",
    });
    await vi.waitFor(() => expect(setContent).toHaveBeenCalled());
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/api/mail/signature?accountId=acc-1");
  });

  it("haengt eigene Signatur an, wenn nur das Zitat einen Marker traegt", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo) => {
      const url = String(input);
      const html = url.includes("acc-office")
        ? `<div data-erp-signature="1"><p>Office</p></div>`
        : `<div data-erp-signature="1"><p>Max</p></div>`;
      return new Response(JSON.stringify({ html, enabled: true }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderDialogWithAccounts(
      {
        accountId: "acc-1",
        to: [{ address: "x@y.test", name: null }],
        subject: "Re: Test",
        bodyHtml: "<p>Antwort</p>",
        quotedHtml:
          '<blockquote><div data-erp-signature="1"><p>Original</p></div></blockquote>',
      },
      COMPOSE_ACCOUNTS,
    );

    await vi.waitFor(() => {
      const content = String(setContent.mock.calls.at(-1)?.[0]);
      expect(content).toContain("Antwort");
      expect(content).toContain("Max");
      expect(content).toContain("Original");
    });

    const beforeSwitch = String(setContent.mock.calls.at(-1)?.[0]);
    expect(beforeSwitch.indexOf("Antwort")).toBeLessThan(beforeSwitch.indexOf("Max"));
    expect(beforeSwitch.indexOf("Max")).toBeLessThan(beforeSwitch.indexOf("Original"));

    await switchComposeFromToOffice();

    await vi.waitFor(() =>
      expect(fetchMock.mock.calls.some((call) => String(call[0]).includes("accountId=acc-office"))).toBe(
        true,
      ),
    );

    await vi.waitFor(() => {
      const content = String(setContent.mock.calls.at(-1)?.[0]);
      expect(content).toContain("Office");
      expect(content).toContain("Original");
      expect(content).not.toContain("Max");
    });
  });

  it("ersetzt die Signatur beim From-Wechsel solange nicht getippt wurde", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo) => {
      const url = String(input);
      const html = url.includes("acc-office")
        ? `<div data-erp-signature="1"><p>Office</p></div>`
        : `<div data-erp-signature="1"><p>Max</p></div>`;
      return new Response(JSON.stringify({ html, enabled: true }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderDialogWithAccounts(
      {
        accountId: "acc-1",
        to: [{ address: "x@y.test", name: null }],
        subject: "T",
        bodyHtml: "<p>Body</p>",
      },
      COMPOSE_ACCOUNTS,
    );
    await vi.waitFor(() => expect(String(setContent.mock.calls.at(-1)?.[0])).toContain("Max"));

    await vi.waitFor(() => expect(selectOnValueChangeRef.current).toBeTruthy());
    selectOnValueChangeRef.current!("acc-office");

    await vi.waitFor(() =>
      expect(fetchMock.mock.calls.some((call) => String(call[0]).includes("accountId=acc-office"))).toBe(
        true,
      ),
    );

    await vi.waitFor(() => expect(String(setContent.mock.calls.at(-1)?.[0])).toContain("Office"));
    expect(String(setContent.mock.calls.at(-1)?.[0])).toContain("Body");
    expect(String(setContent.mock.calls.at(-1)?.[0])).not.toContain("Max");
  });

  it("ersetzt die Signatur nicht beim From-Wechsel nach dem Tippen", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo) => {
      const url = String(input);
      const html = url.includes("acc-office")
        ? `<div data-erp-signature="1"><p>Office</p></div>`
        : `<div data-erp-signature="1"><p>Max</p></div>`;
      return new Response(JSON.stringify({ html, enabled: true }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderDialogWithAccounts(
      {
        accountId: "acc-1",
        to: [{ address: "x@y.test", name: null }],
        subject: "T",
        bodyHtml: "<p>Body</p>",
      },
      COMPOSE_ACCOUNTS,
    );
    await vi.waitFor(() => expect(String(setContent.mock.calls.at(-1)?.[0])).toContain("Max"));

    editorHtml = `${editorHtml}x`;

    await vi.waitFor(() => expect(selectOnValueChangeRef.current).toBeTruthy());
    selectOnValueChangeRef.current!("acc-office");

    await vi.waitFor(() =>
      expect(fetchMock.mock.calls.some((call) => String(call[0]).includes("accountId=acc-office"))).toBe(
        true,
      ),
    );

    const content = String(setContent.mock.calls.at(-1)?.[0]);
    expect(content).toContain("Max");
    expect(content).not.toContain("Office");
  });
});
