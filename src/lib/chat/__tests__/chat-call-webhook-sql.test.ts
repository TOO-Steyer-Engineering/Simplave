import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(
    process.cwd(),
    "database/migrations/20260920200000_chat_call_webhook_events.sql",
  ),
  "utf8",
);

describe("chat call webhook migration", () => {
  it("defines a security-definer RPC with a fixed search path", () => {
    expect(sql).toMatch(
      /create or replace function public\.chat_call_webhook_room_finished\s*\(\s*p_livekit_room text,\s*p_reason text\s*\)\s*returns uuid/i,
    );
    expect(sql).toMatch(/security definer\s+set search_path = pg_catalog, public, chat/i);
  });

  it("uses an exact room lookup and only transitions nonterminal calls", () => {
    expect(sql).toMatch(/c\.livekit_room\s*=\s*p_livekit_room/i);
    expect(sql).not.toMatch(/livekit_room\s+like/i);
    expect(sql).not.toMatch(/livekit_room\s+ilike/i);
    expect(sql).toMatch(/c\.status\s+in\s*\(\s*'ringing',\s*'active'\s*\)/i);
    expect(sql).toMatch(/for update/i);
  });

  it("stores a normalized reason and emits exactly one failed call event", () => {
    expect(sql).toMatch(/status\s*=\s*'failed'/i);
    expect(sql).toMatch(/ended_reason\s*=\s*'livekit_room_finished'/i);
    expect(sql).toMatch(
      /chat_call_emit_event\([^;]*,\s*'failed'\s*\)/i,
    );
    expect(
      sql.match(/chat_call_emit_event\([^;]*,\s*'failed'\s*\)/gi),
    ).toHaveLength(1);
  });

  it("allows execution only for service_role", () => {
    expect(sql).toMatch(
      /revoke all on function public\.chat_call_webhook_room_finished\(text,\s*text\)\s+from public,\s*anon,\s*authenticated/i,
    );
    expect(sql).toMatch(
      /grant execute on function public\.chat_call_webhook_room_finished\(text,\s*text\)\s+to service_role/i,
    );
    expect(sql).not.toMatch(
      /grant execute on function public\.chat_call_webhook_room_finished\(text,\s*text\)\s+to (?:public|anon|authenticated)/i,
    );
  });

  it("reloads the PostgREST schema before committing", () => {
    expect(sql).toMatch(
      /notify\s+pgrst,\s*'reload schema';\s*commit;/i,
    );
  });
});
