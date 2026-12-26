import { describe, expect, it } from "vitest";
import {
  orderAndCapActions,
  selectProviders,
  type DomainActionProvider,
} from "@/lib/ai/domain-action-registry";
import type { AtlasBriefingAction } from "@/lib/ai/atlas-follow-up";

function fakeProvider(id: string, domain: DomainActionProvider["domain"], priority: number): DomainActionProvider {
  return { id, domain, priority, load: async () => [] };
}

function fakeAction(id: string): AtlasBriefingAction {
  return { id, label: id, followUp: { kind: "dunning_create", label: id } };
}

function fakeActionOfKind(
  id: string,
  kind: AtlasBriefingAction["followUp"]["kind"],
): AtlasBriefingAction {
  return { id, label: id, followUp: { kind, label: id } };
}

describe("selectProviders", () => {
  const providers = [
    fakeProvider("dunning", "dunning", 10),
    fakeProvider("invoices", "invoices", 20),
    fakeProvider("offers", "offers", 30),
  ];

  it("aktiviert alle bei overview, nach Priorität sortiert", () => {
    const got = selectProviders(providers, ["overview"]).map((p) => p.id);
    expect(got).toEqual(["dunning", "invoices", "offers"]);
  });

  it("aktiviert nur passende Domänen", () => {
    const got = selectProviders(providers, ["invoices"]).map((p) => p.id);
    expect(got).toEqual(["invoices"]);
  });

  it("dedupliziert nicht, sortiert aber stabil nach Priorität", () => {
    const got = selectProviders(providers, ["offers", "dunning"]).map((p) => p.id);
    expect(got).toEqual(["dunning", "offers"]);
  });
});

describe("orderAndCapActions", () => {
  it("behält Gruppen-Reihenfolge und kappt auf cap", () => {
    const groups = [
      [fakeAction("a1"), fakeAction("a2")],
      [fakeAction("b1")],
    ];
    const { actions, primaryFollowUp } = orderAndCapActions(groups, 2);
    expect(actions.map((a) => a.id)).toEqual(["a1", "a2"]);
    expect(primaryFollowUp?.label).toBe("a1");
  });

  it("primaryFollowUp ist null ohne Aktionen", () => {
    expect(orderAndCapActions([], 14).primaryFollowUp).toBeNull();
  });

  // Fix 4 (Registry-Härtung, AS1-Review): open_dialog darf nie primärer Follow-up
  // sein — der "Ja"-Antwort-Pfad läuft server-seitig und kann keinen Client-Dialog öffnen.
  it("überspringt open_dialog an Position 0 zugunsten des nächsten Follow-ups", () => {
    const groups = [
      [fakeActionOfKind("a1", "open_dialog"), fakeActionOfKind("a2", "document_send")],
    ];
    const { primaryFollowUp } = orderAndCapActions(groups, 14);
    expect(primaryFollowUp?.label).toBe("a2");
    expect(primaryFollowUp?.kind).toBe("document_send");
  });

  it("primaryFollowUp ist null, wenn NUR open_dialog-Aktionen vorhanden sind", () => {
    const groups = [
      [fakeActionOfKind("a1", "open_dialog"), fakeActionOfKind("a2", "open_dialog")],
    ];
    expect(orderAndCapActions(groups, 14).primaryFollowUp).toBeNull();
  });
});
