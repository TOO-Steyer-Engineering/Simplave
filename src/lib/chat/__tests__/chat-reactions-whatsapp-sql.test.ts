import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "database/migrations/20260920100000_chat_reactions_whatsapp_emojis.sql"),
  "utf8",
);

describe("chat reactions whatsapp emoji migration", () => {
  it("erweitert den Emoji-Check und chat_toggle_reaction", () => {
    expect(sql).toContain("drop constraint if exists chat_message_reactions_emoji_check");
    expect(sql).toMatch(/emoji in \('👍', '❤️', '😂', '😮', '😢', '🙏', '🎉', '🔥', '👀'\)/);
    expect(sql).toContain("create or replace function public.chat_toggle_reaction");
    expect(sql).toMatch(
      /p_emoji not in \('👍', '❤️', '😂', '😮', '😢', '🙏', '🎉', '🔥', '👀'\)/,
    );
  });
});
