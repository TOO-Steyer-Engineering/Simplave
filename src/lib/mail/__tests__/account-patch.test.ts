import { describe, expect, it } from "vitest";

import { buildMailAccountUpdate } from "@/lib/mail/account-patch";

describe("buildMailAccountUpdate", () => {
  it("schreibt den Kontotyp team in das Update", () => {
    const result = buildMailAccountUpdate({
      kind: "team",
      displayName: "Office",
    });
    expect(result).toEqual({
      ok: true,
      update: { kind: "team", display_name: "Office" },
    });
  });

  it("lehnt einen ungueltigen Kontotyp ab", () => {
    expect(buildMailAccountUpdate({ kind: "group" })).toEqual({
      ok: false,
      error: "invalid kind",
    });
  });

  it("erzwingt polling fuer Graph auch wenn PATCH push sendet", () => {
    const result = buildMailAccountUpdate({
      provider: "microsoft365_graph",
      syncMode: "push",
    });
    expect(result).toEqual({
      ok: true,
      update: { provider: "microsoft365_graph", sync_mode: "polling", auth_method: "oauth" },
    });
  });

  it("ueberschreibt ntlm bei Graph mit oauth", () => {
    const result = buildMailAccountUpdate({
      provider: "microsoft365_graph",
      authMethod: "ntlm",
    });
    expect(result).toEqual({
      ok: true,
      update: { provider: "microsoft365_graph", auth_method: "oauth" },
    });
  });
});
