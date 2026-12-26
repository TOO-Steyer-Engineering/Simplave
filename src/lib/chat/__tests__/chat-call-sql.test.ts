import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "database/migrations/20260909100000_chat_audio_calls.sql"),
  "utf8",
);

const kindSql = readFileSync(
  join(process.cwd(), "database/migrations/20260909110000_chat_list_messages_kind.sql"),
  "utf8",
);

describe("chat audio calls migration", () => {
  it("legt chat.calls, messages.kind und Call-RPCs an", () => {
    expect(sql).toContain("create table if not exists chat.calls");
    expect(sql).toContain("chat.messages");
    expect(sql).toMatch(/kind text not null default 'text'/);
    expect(sql).toContain("chat_call_start");
    expect(sql).toContain("chat_call_incoming");
    expect(sql).toContain("busy");
    expect(sql).toContain("not_dm");
    expect(sql).toContain("grant execute on function public.chat_call_start");
  });
});

describe("chat_list_messages kind migration", () => {
  it("droppt und ersetzt chat_list_messages mit kind in RETURNS TABLE", () => {
    expect(kindSql).toContain("drop function if exists public.chat_list_messages(uuid, timestamptz)");
    expect(kindSql).toContain("create function public.chat_list_messages");
    expect(kindSql).toMatch(/returns table \([\s\S]*kind text/);
    expect(kindSql).toContain("coalesce(m.kind, 'text')");
    expect(kindSql).toContain("grant execute on function public.chat_list_messages(uuid, timestamptz)");
  });
});
