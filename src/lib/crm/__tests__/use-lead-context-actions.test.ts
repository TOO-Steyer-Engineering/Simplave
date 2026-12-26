import { describe, expect, it, vi } from "vitest";

import { buildLeadContextActions } from "@/lib/crm/use-lead-context-actions";
import type { CrmLeadRow, CrmPipelineStage } from "@/lib/crm/types";

const stages = [
  { id: "s1", stage_key: "new", label: "Neu", sort_order: 1, is_won: false, is_lost: false, default_probability: 10 },
  { id: "s2", stage_key: "won", label: "Gewonnen", sort_order: 2, is_won: true, is_lost: false, default_probability: 100 },
] as CrmPipelineStage[];

const lead = { id: "l1", company: "Acme", stage_id: "s1", owner_user_id: "u1" } as unknown as CrmLeadRow;

function build(overrides: Partial<Parameters<typeof buildLeadContextActions>[0]> = {}) {
  return buildLeadContextActions({
    lead,
    stages,
    ownerOptions: [{ user_id: "u1", label: "Anna" }],
    canWrite: true,
    documentsAction: null,
    t: (key: string) => key,
    onOpen: vi.fn(),
    onStage: vi.fn(),
    onOwner: vi.fn(),
    onConvertToCustomer: vi.fn(),
    onConvertToOpportunity: vi.fn(),
    ...overrides,
  });
}

function byId(actions: ReturnType<typeof build>, id: string) {
  return actions.find((a) => a.id === id);
}

describe("buildLeadContextActions", () => {
  it("lists every stage, including won and lost", () => {
    expect(byId(build(), "stage")!.children).toHaveLength(2);
  });

  it("marks the current stage as checked and disabled", () => {
    const current = byId(build(), "stage")!.children!.find((c) => c.id === "stage:s1");
    expect(current!.checked).toBe(true);
    expect(current!.disabled).toBe(true);
  });

  it("marks the current owner as checked", () => {
    const current = byId(build(), "owner")!.children!.find((c) => c.id === "owner:u1");
    expect(current!.checked).toBe(true);
  });

  it("hides mutating actions without write permission", () => {
    const actions = build({ canWrite: false });
    for (const id of ["stage", "owner", "convert-customer", "convert-opportunity"]) {
      expect(byId(actions, id)!.hidden).toBe(true);
    }
    expect(byId(actions, "open")!.hidden).toBeFalsy();
  });

  it("appends the documents submenu when one is supplied", () => {
    const documentsAction = { id: "documents", label: "Dokumente", children: [{ id: "d1", label: "Hochladen" }] };
    expect(byId(build({ documentsAction }), "documents")).toBeTruthy();
  });

  it("calls onStage with the chosen stage id", () => {
    const onStage = vi.fn();
    const actions = build({ onStage });
    byId(actions, "stage")!.children!.find((c) => c.id === "stage:s2")!.onSelect!();
    expect(onStage).toHaveBeenCalledWith("s2");
  });
});
