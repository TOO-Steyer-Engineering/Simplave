import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "database/migrations/20260910100000_chat_message_reactions.sql"),
  "utf8",
);

describe("chat message reactions migration", () => {
  it("legt chat.message_reactions mit Unique und Emoji-Check an", () => {
    expect(sql).toContain("create table if not exists chat.message_reactions");
    expect(sql).toContain("references chat.messages(id) on delete cascade");
    expect(sql).toContain("primary key (message_id, user_id, emoji)");
    expect(sql).toMatch(/emoji in \('👍', '❤️', '🔥', '👀'\)/);
    expect(sql).toContain("enable row level security");
  });

  it("stellt chat_toggle_reaction bereit", () => {
    expect(sql).toContain("create or replace function public.chat_toggle_reaction");
    expect(sql).toContain("p_message_id uuid");
    expect(sql).toContain("p_emoji text");
    expect(sql).toContain("invalid_emoji");
    expect(sql).toContain("grant execute on function public.chat_toggle_reaction(uuid, text)");
  });

  it("erweitert chat_list_messages um reactions jsonb", () => {
    expect(sql).toContain("drop function if exists public.chat_list_messages(uuid, timestamptz)");
    expect(sql).toMatch(/returns table \([\s\S]*reactions jsonb/);
    expect(sql).toContain("from chat.message_reactions");
    expect(sql).toContain("bool_or(r.user_id = v_uid)");
  });
});
