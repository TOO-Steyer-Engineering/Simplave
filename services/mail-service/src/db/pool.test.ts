import { describe, expect, it, vi } from "vitest";

import { runInSavepoint } from "./pool.js";

describe("runInSavepoint", () => {
  it("released den Savepoint wenn fn gelingt", async () => {
    const query = vi.fn(async () => ({ rows: [] }));
    const client = { query } as never;
    const result = await runInSavepoint(client, "inbound_notify", async () => 7);
    expect(result).toBe(7);
    expect(query.mock.calls[0]?.[0]).toBe("SAVEPOINT inbound_notify");
    expect(query.mock.calls.at(-1)?.[0]).toBe("RELEASE SAVEPOINT inbound_notify");
  });

  it("rollt den Savepoint zurueck und schluckt den Fehler", async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.includes("INSERT")) throw new Error("permission denied");
      return { rows: [] };
    });
    const client = { query } as never;
    const result = await runInSavepoint(client, "inbound_notify", async () => {
      await query("INSERT INTO public.hr_core_notifications");
      return 1;
    });
    expect(result).toBeUndefined();
    expect(query.mock.calls.some((call) => String(call[0]).includes("ROLLBACK TO SAVEPOINT inbound_notify"))).toBe(
      true,
    );
  });
});
