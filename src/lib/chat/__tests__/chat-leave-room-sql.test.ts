import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "database/migrations/20260911140000_chat_leave_room.sql"),
  "utf8",
);

function fn(name: string): string {
  const matches = [
    ...sql.matchAll(new RegExp(`create or replace function public\\.${name}[\\s\\S]*?\\$\\$;`, "gi")),
  ];
  return matches.at(-1)?.[0] ?? "";
}

describe("chat_leave_room migration", () => {
  it("legt chat_leave_room an und erlaubt DM-Selbstaustritt", () => {
    const body = fn("chat_leave_room");
    expect(body).toContain("p_room_id");
    expect(body).toContain("delete from chat.room_members");
    expect(body).toMatch(/kind\s*=\s*'group'/);
    expect(body).toContain("last_member");
    expect(sql).toContain("grant execute on function public.chat_leave_room(uuid)");
  });

  it("stellt chat_ensure_dm so um, dass fehlende Membership nach Leave wiederhergestellt wird", () => {
    const body = fn("chat_ensure_dm");
    expect(body).toContain("on conflict do nothing");
    expect(body).toMatch(/insert into chat\.room_members/);
  });
});
