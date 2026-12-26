import { describe, expect, it } from "vitest";

import { prepareMailHandoff } from "../mail-handoff-service.server";

describe("prepareMailHandoff", () => {
  it("returns blocker when no recipient", async () => {
    const sb = {
      schema: () => ({
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: "c1", name: "X", email: null, invoice_email: null },
                error: null,
              }),
            }),
          }),
        }),
      }),
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: "c1", name: "X", email: null, phone: null },
              error: null,
            }),
            order: () => ({
              limit: async () => ({ data: [], error: null }),
            }),
          }),
        }),
      }),
    } as never;

    const result = await prepareMailHandoff(sb, "t1", {
      kind: "dunning",
      customerId: "c1",
      dunningLevel: 2,
      draftText: "Betreff: Test\n\nBody",
      customerName: "X",
    });

    expect(result.canOpen).toBe(false);
    expect(result.blockers).toContain("no_recipient");
  });
});
