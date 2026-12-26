import { describe, expect, it, vi } from "vitest";
import {
  ATLAS_ACTION_PROVIDERS,
  EVERYDAY_ACTION_PROVIDERS,
  FINANCE_ACTION_PROVIDERS,
  loadBriefingActions,
} from "@/lib/ai/domain-action-providers.server";
import { selectProviders, type DomainActionProvider } from "@/lib/ai/domain-action-registry";
import type { AtlasBriefingAction } from "@/lib/ai/atlas-follow-up";

function action(id: string): AtlasBriefingAction {
  return { id, label: id, followUp: { kind: "document_send", label: id } };
}

function dialogAction(id: string): AtlasBriefingAction {
  return {
    id,
    label: id,
    followUp: { kind: "open_dialog", label: id, dialogId: "delivery_note_new" },
  };
}

// Fake-Provider vermeiden echten DB-Zugriff; wir testen nur die Komposition.
const fakeProviders: DomainActionProvider[] = [
  { id: "dunning", domain: "dunning", priority: 10, load: async () => [action("d1")] },
  { id: "invoices", domain: "invoices", priority: 20, load: async () => [action("i1")] },
  { id: "offers", domain: "offers", priority: 30, load: async () => [action("o1")] },
];

const supabase = {} as never;

describe("loadBriefingActions", () => {
  it("lädt alle Provider bei overview in Prioritätsreihenfolge", async () => {
    const { actions, primaryFollowUp } = await loadBriefingActions(
      supabase,
      "tenant-1",
      ["overview"],
      fakeProviders,
    );
    expect(actions.map((a) => a.id)).toEqual(["d1", "i1", "o1"]);
    expect(primaryFollowUp?.label).toBe("d1");
  });

  it("lädt nur die passende Domäne", async () => {
    const spyLoads = fakeProviders.map((p) => vi.spyOn(p, "load"));
    const { actions } = await loadBriefingActions(supabase, "tenant-1", ["invoices"], fakeProviders);
    expect(actions.map((a) => a.id)).toEqual(["i1"]);
    expect(spyLoads[0]).not.toHaveBeenCalled(); // dunning nicht geladen
    spyLoads.forEach((s) => s.mockRestore());
  });

  // Paritäts-Guard: bindende Reihenfolge-Constraint (Mahnung → Rechnung → Angebot)
  // gegen die ECHTEN FINANCE_ACTION_PROVIDERS abgesichert (rein statisch, kein DB-Zugriff).
  it("erhält die bindende Provider-Reihenfolge in FINANCE_ACTION_PROVIDERS", () => {
    expect(
      selectProviders(FINANCE_ACTION_PROVIDERS, ["overview"]).map((p) => p.id),
    ).toEqual(["dunning", "invoices", "offers", "orders", "deliveries"]);
    expect(FINANCE_ACTION_PROVIDERS.map((p) => p.domain)).toEqual([
      "dunning",
      "invoices",
      "offers",
      "orders",
      "deliveries",
      "credit_notes",
    ]);
  });

  it("Alltags-Provider erscheinen nicht im Overview", () => {
    const overviewIds = selectProviders(ATLAS_ACTION_PROVIDERS, ["overview"]).map((p) => p.id);
    for (const provider of EVERYDAY_ACTION_PROVIDERS) {
      expect(overviewIds).not.toContain(provider.id);
      expect(provider.includeInOverview).toBe(false);
    }
    expect(selectProviders(ATLAS_ACTION_PROVIDERS, ["crm"]).map((p) => p.id)).toContain("crm");
  });

  it("credit_notes-Provider erscheint NICHT im Overview, aber bei expliziter Domäne", () => {
    const overviewIds = selectProviders(FINANCE_ACTION_PROVIDERS, ["overview"]).map((p) => p.id);
    expect(overviewIds).not.toContain("credit_notes");
    const explicitIds = selectProviders(FINANCE_ACTION_PROVIDERS, ["credit_notes"]).map((p) => p.id);
    expect(explicitIds).toEqual(["credit_notes"]);
  });

  // Zusatz-Test (AS1-Review): explizite Domäne gewinnt auch neben "overview" —
  // credit_notes ist trotz includeInOverview:false dabei, wenn explizit angefragt.
  it("credit_notes ist bei ['overview','credit_notes'] dabei (explizite Domäne gewinnt), Reihenfolge nach Priorität", () => {
    const ids = selectProviders(FINANCE_ACTION_PROVIDERS, ["overview", "credit_notes"]).map(
      (p) => p.id,
    );
    expect(ids).toContain("credit_notes");
    expect(ids).toEqual(["dunning", "invoices", "offers", "orders", "deliveries", "credit_notes"]);
  });

  // Fix 6 (Registry-Härtung, AS1-Review): ein werfender Provider darf das gesamte
  // Briefing nicht reißen — die übrigen Provider liefern weiterhin ihre Aktionen.
  it("isoliert einen werfenden Provider — die übrigen Aktionen bleiben erhalten", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const providersWithOneBroken: DomainActionProvider[] = [
      {
        id: "broken",
        domain: "dunning",
        priority: 10,
        load: async () => {
          throw new Error("boom");
        },
      },
      { id: "healthy", domain: "invoices", priority: 20, load: async () => [action("h1")] },
    ];

    const { actions } = await loadBriefingActions(
      supabase,
      "tenant-1",
      ["overview"],
      providersWithOneBroken,
    );

    expect(actions.map((a) => a.id)).toEqual(["h1"]);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "[atlas] provider failed",
      "broken",
      expect.any(Error),
    );
    consoleErrorSpy.mockRestore();
  });

  // Kein Dead-End-Button: ist der Entwurfsmodus fuer den Mandanten abgeschaltet,
  // darf Atlas keine Aktion anbieten, die im Server-Gate mit
  // „ai_disabled_for_tenant" endet. Reine UI-Deep-Links bleiben nutzbar.
  describe("KI-Entwurfsmodus abgeschaltet", () => {
    const mixedProviders: DomainActionProvider[] = [
      { id: "dunning", domain: "dunning", priority: 10, load: async () => [action("d1")] },
      {
        id: "deliveries",
        domain: "deliveries",
        priority: 50,
        load: async () => [dialogAction("dlv1")],
      },
    ];

    it("filtert Entwurfs-Aktionen heraus und behaelt open_dialog", async () => {
      const { actions, primaryFollowUp } = await loadBriefingActions(
        supabase,
        "tenant-1",
        ["overview"],
        mixedProviders,
        { aiDraftingEnabled: false },
      );
      expect(actions.map((a) => a.id)).toEqual(["dlv1"]);
      // open_dialog scheidet als primärer Follow-up ohnehin aus (orderAndCapActions):
      // der "Ja"-Pfad läuft serverseitig und kann keinen Client-Dialog öffnen.
      expect(primaryFollowUp).toBeNull();
    });

    it("liefert keinen Folge-Vorschlag, wenn nur Entwurfs-Aktionen vorlagen", async () => {
      const { actions, primaryFollowUp } = await loadBriefingActions(
        supabase,
        "tenant-1",
        ["dunning"],
        mixedProviders,
        { aiDraftingEnabled: false },
      );
      expect(actions).toEqual([]);
      expect(primaryFollowUp).toBeNull();
    });

    it("laesst bei aktiviertem Entwurfsmodus alles unveraendert (Default)", async () => {
      const { actions } = await loadBriefingActions(supabase, "tenant-1", ["overview"], mixedProviders);
      expect(actions.map((a) => a.id)).toEqual(["d1", "dlv1"]);
    });
  });
});
