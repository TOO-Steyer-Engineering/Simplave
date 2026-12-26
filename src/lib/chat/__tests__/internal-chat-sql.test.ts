import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "database/migrations/20260908140000_internal_chat.sql"),
  "utf8",
);

function fn(name: string): string {
  const matches = [
    ...sql.matchAll(new RegExp(`create or replace function public\\.${name}[\\s\\S]*?\\$\\$;`, "gi")),
  ];
  return matches.at(-1)?.[0] ?? "";
}

describe("internal chat migration", () => {
  it("legt Schema und Tabellen ohne Client-Policies an", () => {
    expect(sql).toContain("create schema if not exists chat");
    expect(sql).toContain("create table if not exists chat.rooms");
    expect(sql).toContain("create table if not exists chat.dm_pairs");
    expect(sql).toContain("enable row level security");
    expect(sql).toMatch(/revoke all on all tables in schema chat/i);
    expect(sql).not.toMatch(/create policy \w+ on chat\./i);
  });

  it("seedet chat.use an it_admin und employee", () => {
    expect(sql).toContain("('chat.use'");
    expect(sql).toContain("('it_admin', 'chat.use')");
    expect(sql).toContain("('employee', 'chat.use')");
    expect(sql).toContain("select public.apply_role_permission_matrix()");
  });

  it("zeigt chat.use in get_user_access", () => {
    const body = fn("get_user_access");
    expect(body).toMatch(/notifications\|collections\|chat/);
  });

  it("Holding und DM-Regeln stehen in den RPCs", () => {
    expect(fn("chat_ensure_dm")).toContain("self_dm");
    expect(fn("chat_ensure_dm")).toContain("chat.dm_pairs");
    expect(fn("chat_add_member")).toContain("holding_violation");
    expect(fn("chat_add_member")).toContain("dm_locked");
    expect(fn("chat_remove_member")).toContain("last_member");
    expect(fn("chat_send_message")).toContain("too_long");
    expect(fn("chat_send_message")).toContain("empty");
  });

  it("grantet nur die öffentlichen Chat-RPCs", () => {
    expect(sql).toContain("grant execute on function public.chat_list_rooms()");
    expect(sql).toContain("grant execute on function public.chat_unread_count()");
    expect(sql).not.toMatch(/grant execute on function public\.chat_user_has_use/i);
  });

  it("enthält seen in chat_list_messages und member_ids RPC", () => {
    expect(fn("chat_list_messages")).toContain("seen");
    expect(fn("chat_list_member_ids")).toContain("display_name");
    expect(sql).toContain("grant execute on function public.chat_list_member_ids(uuid)");
  });

  it("liefert peer_name für DMs in chat_list_rooms", () => {
    const body = fn("chat_list_rooms");
    expect(body).toContain("peer_name");
    expect(body).toMatch(/when r\.kind = 'dm'/);
  });

  it("stellt chat_room_home_tenant für Benachrichtigungen bereit", () => {
    expect(fn("chat_room_home_tenant")).toContain("home_tenant_id");
    expect(sql).toContain("grant execute on function public.chat_room_home_tenant(uuid)");
  });
});

describe("chat list rooms peer_user_id migration", () => {
  const peerUserSql = readFileSync(
    join(process.cwd(), "database/migrations/20260918100000_chat_list_rooms_peer_user_id.sql"),
    "utf8",
  );

  it("ergänzt peer_user_id für DMs in chat_list_rooms", () => {
    expect(peerUserSql).toContain("drop function if exists public.chat_list_rooms()");
    expect(peerUserSql).toContain("peer_user_id uuid");
    expect(peerUserSql).toContain("as peer_user_id");
    expect(peerUserSql).toMatch(/when r\.kind = 'dm'/);
  });
});

describe("chat list rooms peer_name migration", () => {
  const peerSql = readFileSync(
    join(process.cwd(), "database/migrations/20260908210000_chat_list_rooms_peer_name.sql"),
    "utf8",
  );

  it("ersetzt chat_list_rooms mit benanntem peer_name", () => {
    expect(peerSql).toContain("drop function if exists public.chat_list_rooms()");
    expect(peerSql).toContain("as peer_name");
    expect(peerSql).toContain("hr_core_employees");
  });
});
