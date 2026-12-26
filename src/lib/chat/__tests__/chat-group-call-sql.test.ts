import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = join(
  process.cwd(),
  "database/migrations/20260921100000_chat_group_calls.sql",
);
const sql = existsSync(migrationPath) ? readFileSync(migrationPath, "utf8") : "";

function functionBody(name: string): string {
  const start = sql.search(
    new RegExp(`create or replace function public\\.${name}\\b`, "i"),
  );
  if (start < 0) return "";
  const rest = sql.slice(start);
  const end = rest.search(/\n\$\$;\s*(?:\n|$)/);
  return end < 0 ? rest : rest.slice(0, end + 4);
}

function matchIndex(body: string, pattern: RegExp): number {
  return body.search(pattern);
}

function expectRoomBeforeCallLock(body: string): void {
  const roomLockAt = matchIndex(
    body,
    /from chat\.rooms\b[^;]*\bfor update/i,
  );
  const callLockAt = matchIndex(
    body,
    /from chat\.calls\b[^;]*\bfor update/i,
  );
  expect(roomLockAt).toBeGreaterThanOrEqual(0);
  expect(callLockAt).toBeGreaterThan(roomLockAt);
}

describe("chat group call participant migration", () => {
  it("is an atomic, idempotent schema migration", () => {
    const beginAt = sql.search(/\bbegin;/i);
    const firstDdlAt = sql.search(/\balter table\b|\bcreate table\b/i);
    expect(beginAt).toBeGreaterThanOrEqual(0);
    expect(firstDdlAt).toBeGreaterThan(beginAt);
    expect(sql).toMatch(/commit;\s*$/i);
    expect(sql).toContain("add column if not exists initiated_by");
    expect(sql).toContain("add column if not exists media_mode");
    expect(sql).toContain("create table if not exists chat.call_participants");
    expect(sql).toMatch(
      /primary key\s*\(\s*call_id\s*,\s*user_id\s*\)/i,
    );
    expect(sql).toMatch(
      /check\s*\(\s*state\s+in\s*\(\s*'invited'\s*,\s*'joined'\s*,\s*'declined'\s*,\s*'left'\s*,\s*'missed'\s*\)\s*\)/i,
    );
    expect(sql).toMatch(
      /check\s*\(\s*media_mode\s+in\s*\(\s*'audio'\s*,\s*'video'\s*\)\s*\)/i,
    );
    expect(sql).toMatch(
      /create table if not exists chat\.livekit_removal_queue\s*\([\s\S]*livekit_room text not null[\s\S]*user_id uuid not null[\s\S]*attempts integer not null default 0[\s\S]*next_attempt_at timestamptz not null default now\(\)[\s\S]*created_at timestamptz not null default now\(\)[\s\S]*last_error_code text[\s\S]*primary key\s*\(\s*livekit_room\s*,\s*user_id\s*\)/i,
    );
    expect(sql).toMatch(
      /revoke all on table chat\.livekit_removal_queue\s+from public, anon, authenticated, service_role/i,
    );
  });

  it("backfills deterministic participant states before dropping legacy columns", () => {
    const backfillAt = sql.indexOf("insert into chat.call_participants");
    const verifiedAt = sql.indexOf("chat_call_participant_backfill_incomplete");
    const dropCallerAt = sql.indexOf("drop column if exists caller_id");
    const dropCalleeAt = sql.indexOf("drop column if exists callee_id");

    expect(backfillAt).toBeGreaterThan(-1);
    expect(verifiedAt).toBeGreaterThan(backfillAt);
    expect(dropCallerAt).toBeGreaterThan(verifiedAt);
    expect(dropCalleeAt).toBeGreaterThan(verifiedAt);

    expect(sql).toMatch(/initiated_by\s*=\s*caller_id/i);
    expect(sql).toMatch(/media_mode\s*=\s*'audio'/i);
    expect(sql).toMatch(
      /when\s+c\.status\s*=\s*'ringing'[\s\S]*then\s*'joined'[\s\S]*then\s*'invited'/i,
    );
    expect(sql).toMatch(
      /when\s+c\.status\s*=\s*'active'[\s\S]*then\s*'joined'/i,
    );
    expect(sql).toMatch(
      /when\s+c\.status\s*=\s*'rejected'[\s\S]*then\s*'left'[\s\S]*then\s*'declined'/i,
    );
    expect(sql).toMatch(
      /when\s+c\.status\s*=\s*'missed'[\s\S]*then\s*'left'[\s\S]*then\s*'missed'/i,
    );
    expect(sql).toMatch(
      /when\s+c\.status\s+in\s*\(\s*'ended'\s*,\s*'failed'\s*\)[\s\S]*then\s*'left'/i,
    );
    expect(sql).toMatch(/coalesce\s*\(\s*c\.ended_at\s*,\s*c\.started_at\s*,\s*c\.created_at\s*\)/i);
    expect(sql).toContain("expected_caller_state_count");
    expect(sql).toContain("expected_callee_state_count");
    expect(sql).toMatch(
      /when\s+c\.status\s+in\s*\(\s*'ended'\s*,\s*'failed'\s*\)\s+and\s+c\.started_at\s+is\s+not\s+null\s+then\s+c\.started_at\s+else\s+null/i,
    );
    expect(sql).not.toMatch(
      /when\s+c\.status\s+in\s*\(\s*'ended'\s*,\s*'failed'\s*\)\s+then\s+coalesce\s*\(\s*c\.started_at\s*,\s*c\.created_at\s*\)/i,
    );
  });

  it("normalizes the call status contract and replaces legacy indexes", () => {
    expect(sql).toMatch(
      /update\s+chat\.calls[\s\S]*status\s*=\s*'ended'[\s\S]*status\s+in\s*\(\s*'rejected'\s*,\s*'missed'\s*\)/i,
    );
    expect(sql).toMatch(
      /check\s*\(\s*status\s+in\s*\(\s*'ringing'\s*,\s*'active'\s*,\s*'ended'\s*,\s*'failed'\s*\)\s*\)/i,
    );
    expect(sql).toContain("drop index if exists chat.chat_calls_one_busy_per_user");
    expect(sql).toContain("drop index if exists chat.chat_calls_one_busy_per_callee");
    expect(sql).toMatch(
      /create unique index if not exists chat_calls_one_nonterminal_per_room[\s\S]*on chat\.calls\s*\(\s*room_id\s*\)[\s\S]*where status in\s*\(\s*'ringing'\s*,\s*'active'\s*\)/i,
    );
    expect(sql).toMatch(
      /create unique index if not exists chat_call_participants_one_busy_per_user[\s\S]*on chat\.call_participants\s*\(\s*user_id\s*\)[\s\S]*where state in\s*\(\s*'invited'\s*,\s*'joined'\s*\)/i,
    );
    const duplicateCheckAt = sql.indexOf("chat_call_livekit_room_duplicate");
    const livekitIndexAt = sql.indexOf("chat_calls_livekit_room_unique");
    expect(duplicateCheckAt).toBeGreaterThanOrEqual(0);
    expect(livekitIndexAt).toBeGreaterThan(duplicateCheckAt);
    expect(sql).toMatch(
      /group by\s+c\.livekit_room[\s\S]*having\s+count\s*\(\s*\*\s*\)\s*>\s*1[\s\S]*chat_call_livekit_room_duplicate/i,
    );
  });

  it("binds chat.use to current membership and a room tenant", () => {
    const body = functionBody("chat_actor_has_room_use");
    expect(body).toMatch(
      /security definer[\s\S]*set search_path = pg_catalog, public, chat/i,
    );
    expect(body).toContain("auth.uid()");
    expect(body).toMatch(
      /from chat\.room_members rm[\s\S]*rm\.room_id\s*=\s*p_room_id[\s\S]*rm\.user_id\s*=\s*auth\.uid\(\)/i,
    );
    expect(body).toMatch(
      /from chat\.room_tenants rt[\s\S]*rt\.room_id\s*=\s*p_room_id[\s\S]*chat_user_has_use\s*\(\s*auth\.uid\(\)\s*,\s*rt\.tenant_id\s*\)/i,
    );
    expect(sql).toMatch(
      /revoke all on function public\.chat_actor_has_room_use\(uuid\)\s+from public, anon, authenticated/i,
    );
  });

  it("defines one deterministic eligible-user source for call snapshots", () => {
    const body = functionBody("chat_call_eligible_room_users");
    expect(body).toMatch(
      /returns table\s*\(\s*user_id uuid\s*\)[\s\S]*security definer[\s\S]*set search_path = pg_catalog, public, chat/i,
    );
    expect(body).toMatch(
      /from chat\.room_members rm[\s\S]*where rm\.room_id\s*=\s*p_room_id/i,
    );
    expect(body).toMatch(
      /exists\s*\([\s\S]*from chat\.room_tenants rt[\s\S]*rt\.room_id\s*=\s*p_room_id[\s\S]*chat_user_has_use\s*\(\s*rm\.user_id\s*,\s*rt\.tenant_id\s*\)/i,
    );
    expect(body).toMatch(/order by\s+rm\.user_id/i);
    expect(sql).toMatch(
      /revoke all on function public\.chat_call_eligible_room_users\(uuid\)\s+from public, anon, authenticated/i,
    );
  });

  it("starts room snapshots under locks and maps uniqueness races", () => {
    const body = functionBody("chat_call_start");
    expect(body).toMatch(
      /p_room_id uuid,\s*p_media_mode text[\s\S]*security definer[\s\S]*set search_path = pg_catalog, public, chat/i,
    );
    expect(body).toContain("auth.uid()");
    expect(body).toContain("chat_actor_has_room_use(p_room_id)");
    expect(body).not.toContain("chat_actor_has_use_any()");
    expect(body).toMatch(/r\.kind\s+in\s*\(\s*'dm'\s*,\s*'group'\s*\)/i);
    expect(body).toMatch(/from chat\.rooms[\s\S]*for update/i);
    expect(body).toMatch(/from chat\.room_members[\s\S]*for update/i);
    expect(body.indexOf("chat_actor_has_room_use(p_room_id)")).toBeGreaterThan(
      matchIndex(body, /from chat\.rooms[\s\S]*?for update/i),
    );
    expect(body.indexOf("chat_actor_has_room_use(p_room_id)")).toBeLessThan(
      matchIndex(body, /from chat\.room_members[\s\S]*?for update/i),
    );
    expect(body).toMatch(
      /insert into chat\.call_participants[\s\S]*select[\s\S]*chat_call_eligible_room_users/i,
    );
    expect(body).toMatch(
      /case\s+when\s+eligible\.user_id\s*=\s*v_uid\s+then\s+'joined'\s+else\s+'invited'\s+end/i,
    );
    expect(body).toContain("room_busy");
    expect(body).toContain("busy");
    expect(body.match(/unique_violation/gi)?.length).toBeGreaterThanOrEqual(2);
    expect(body).not.toMatch(/limit\s+16/i);
  });

  it("serializes eligible users globally before busy checks and insertion", () => {
    const body = functionBody("chat_call_start");
    const advisoryAt = body.indexOf("pg_advisory_xact_lock");
    const participantBusyAt = matchIndex(
      body,
      /from chat\.call_participants cp/i,
    );
    const callInsertAt = body.indexOf("insert into chat.calls");
    const participantInsertAt = body.indexOf(
      "insert into chat.call_participants",
    );

    expect(advisoryAt).toBeGreaterThanOrEqual(0);
    expect(advisoryAt).toBeLessThan(participantBusyAt);
    expect(advisoryAt).toBeLessThan(callInsertAt);
    expect(advisoryAt).toBeLessThan(participantInsertAt);
    expect(body).toMatch(
      /pg_advisory_xact_lock\s*\(\s*hashtextextended\s*\(\s*'chat-call-user:'\s*\|\|\s*v_eligible\.user_id::text\s*,\s*v_advisory_seed\s*\)\s*\)/i,
    );
    expect(body).toMatch(
      /v_advisory_seed\s+constant bigint\s*:=\s*\d+/i,
    );
    expect(body).toMatch(
      /for v_eligible in[\s\S]*order by\s+eligible\.user_id[\s\S]*pg_advisory_xact_lock/i,
    );
  });

  it("uses the same eligible snapshot source for locks, busy, and ordered insert", () => {
    const body = functionBody("chat_call_start");
    expect(
      body.match(/chat_call_eligible_room_users\s*\(\s*p_room_id\s*\)/gi)
        ?.length ?? 0,
    ).toBeGreaterThanOrEqual(4);
    expect(body).toMatch(
      /from public\.chat_call_eligible_room_users\s*\(\s*p_room_id\s*\)\s+eligible[\s\S]*join chat\.call_participants cp\s+on cp\.user_id\s*=\s*eligible\.user_id/i,
    );
    expect(body).toMatch(
      /insert into chat\.call_participants[\s\S]*from public\.chat_call_eligible_room_users\s*\(\s*p_room_id\s*\)\s+eligible[\s\S]*eligible\.user_id\s*=\s*any\s*\(\s*v_eligible_user_ids\s*\)[\s\S]*order by\s+eligible\.user_id/i,
    );
    expect(body).not.toMatch(
      /insert into chat\.call_participants[\s\S]*from chat\.room_members/i,
    );
    expect(body).toMatch(
      /get diagnostics v_member_count = row_count;[\s\S]*if v_member_count < 2 then[\s\S]*not_enough_members/i,
    );
  });

  it("locks join transitions and caps only joined participants at 16", () => {
    const body = functionBody("chat_call_join");
    expectRoomBeforeCallLock(body);
    expect(body).toContain("chat_actor_has_room_use(v_room_id)");
    expect(body).not.toContain("chat_actor_has_use_any()");
    expect(body).toMatch(/state\s*=\s*'invited'/i);
    expect(body).toMatch(
      /count\s*\(\s*\*\s*\)[\s\S]*state\s*=\s*'joined'[\s\S]*(?:>=\s*16|<\s*16)/i,
    );
    expect(body).toContain("call_full");
    expect(body).toMatch(
      /status\s*=\s*'active'[\s\S]*started_at\s*=\s*coalesce\s*\(\s*started_at\s*,\s*now\(\)\s*\)/i,
    );
  });

  it("implements participant lifecycle without prematurely ending group calls", () => {
    const decline = functionBody("chat_call_decline");
    const leave = functionBody("chat_call_leave");
    const endForAll = functionBody("chat_call_end_for_all");
    const heartbeat = functionBody("chat_call_heartbeat");

    for (const body of [decline, leave, endForAll, heartbeat]) {
      expectRoomBeforeCallLock(body);
      expect(body).toContain("chat_actor_has_room_use(v_room_id)");
      expect(body).not.toContain("chat_actor_has_use_any()");
    }

    expect(decline).toMatch(/state\s*=\s*'declined'/i);
    expect(decline).toMatch(/user_id\s*<>\s*v_call\.initiated_by/i);
    expect(decline).toMatch(/state\s*=\s*'invited'/i);

    expect(leave).toMatch(/state\s*=\s*'left'/i);
    expect(leave).toMatch(/state\s*=\s*'joined'/i);
    expect(leave).toMatch(/state\s*=\s*'missed'/i);
    expect(leave.match(/chat_call_emit_event/gi)).toHaveLength(1);

    expect(endForAll).toMatch(
      /v_call\.initiated_by\s*<>\s*v_uid[\s\S]*not_initiator/i,
    );
    expect(endForAll).toMatch(
      /state\s*=\s*case[\s\S]*'invited'\s+then\s+'missed'[\s\S]*else\s+'left'/i,
    );
    expect(endForAll.match(/chat_call_emit_event/gi)).toHaveLength(1);

    expect(heartbeat).toMatch(
      /update chat\.call_participants[\s\S]*set last_seen_at\s*=\s*now\(\)[\s\S]*last_seen_at\s+is\s+null[\s\S]*last_seen_at\s*<=\s*now\(\)\s*-\s*interval\s+'10 seconds'/i,
    );
    expect(heartbeat).toMatch(
      /if not found then[\s\S]*select cp\.last_seen_at[\s\S]*cp\.state\s*=\s*'joined'/i,
    );
    expect(heartbeat).toMatch(/state\s*=\s*'joined'/i);
  });

  it("restores participant-aware, idempotent chat_call_fail", () => {
    const body = functionBody("chat_call_fail");

    expectRoomBeforeCallLock(body);
    expect(body).toMatch(
      /p_call_id uuid,\s*p_reason text[\s\S]*security definer[\s\S]*set search_path = pg_catalog, public, chat/i,
    );
    expect(body).toContain("auth.uid()");
    expect(body).toContain("chat_actor_has_room_use(v_room_id)");
    expect(body).toMatch(
      /from chat\.call_participants cp[\s\S]*cp\.call_id\s*=\s*p_call_id[\s\S]*cp\.user_id\s*=\s*v_uid[\s\S]*cp\.state\s*=\s*'joined'/i,
    );
    expect(body).toMatch(
      /v_reason constant text\s*:=\s*case[\s\S]*'no_media'[\s\S]*'livekit'[\s\S]*'connection_failed'[\s\S]*else 'livekit'/i,
    );
    expect(body).toMatch(
      /case\s+lower\s*\(\s*btrim\s*\(\s*coalesce\s*\(\s*p_reason\s*,\s*''\s*\)\s*\)\s*\)/i,
    );
    expect(body).toMatch(
      /v_call\.status not in\s*\(\s*'ringing'\s*,\s*'active'\s*\)[\s\S]*not_active/i,
    );
    expect(body).toMatch(
      /state\s*=\s*case[\s\S]*'joined'\s+then\s+'left'[\s\S]*'invited'\s+then\s+'missed'/i,
    );
    expect(body).toMatch(/set status\s*=\s*'failed'/i);
    expect(body).toMatch(/ended_reason\s*=\s*v_reason/i);
    expect(body.match(/chat_call_emit_event/gi)).toHaveLength(1);
    expect(sql).toMatch(
      /grant execute on function public\.chat_call_fail\(uuid, text\)\s+to authenticated/i,
    );
  });

  it("expires 30-second invites while preserving active calls", () => {
    const body = functionBody("chat_call_expire_ringing");
    expect(body).toContain("auth.uid()");
    expect(body).toContain("chat_actor_has_room_use(v_room.id)");
    expect(body).not.toContain("chat_actor_has_use_any()");
    expectRoomBeforeCallLock(body);
    expect(body).toMatch(
      /state\s*=\s*'missed'[\s\S]*state\s*=\s*'invited'[\s\S]*interval\s+'30 seconds'/i,
    );
    expect(body).toMatch(
      /v_call\.status\s*=\s*'ringing'[\s\S]*user_id\s*<>\s*v_call\.initiated_by[\s\S]*state\s*=\s*'joined'/i,
    );
    expect(body).not.toMatch(
      /set\s+status\s*=\s*'ended'[\s\S]*where[\s\S]*status\s*=\s*'active'/i,
    );
    expect(body.match(/chat_call_emit_event/gi)).toHaveLength(1);
  });

  it("returns stable participant JSON only to current authorized participants", () => {
    for (const name of ["chat_call_incoming", "chat_call_get"]) {
      const body = functionBody(name);
      expect(body).toMatch(/security definer[\s\S]*set search_path = pg_catalog, public, chat/i);
      expect(body).toContain("auth.uid()");
      expect(body).toContain("chat_actor_has_room_use(c.room_id)");
      expect(body).not.toContain("chat_actor_has_use_any()");
      expect(body).toMatch(/from chat\.call_participants/i);
      expect(body).toMatch(/jsonb_agg\s*\([\s\S]*order by\s+cp\.user_id/i);
    }
    expect(functionBody("chat_call_incoming")).toMatch(
      /cp_self\.state\s*=\s*'invited'/i,
    );
  });

  it("keeps active-room lookup membership protected", () => {
    const body = functionBody("chat_call_active_room_name");
    expect(body).toContain("auth.uid()");
    expect(body).toContain("chat_actor_has_room_use(p_room_id)");
    expect(body).not.toContain("chat_actor_has_use_any()");
    expect(body).toMatch(
      /join chat\.call_participants cp[\s\S]*cp\.user_id\s*=\s*v_uid[\s\S]*cp\.state\s+in\s*\(\s*'invited'\s*,\s*'joined'\s*\)/i,
    );
    expect(body).toMatch(/status\s+in\s*\(\s*'ringing'\s*,\s*'active'\s*\)/i);
  });

  it("locks all membership mutations room-first", () => {
    for (const name of ["chat_add_member", "chat_remove_member", "chat_leave_room"]) {
      const body = functionBody(name);
      const roomLockAt = matchIndex(
        body,
        /from chat\.rooms\b[^;]*\bfor update/i,
      );
      expect(roomLockAt).toBeGreaterThanOrEqual(0);
      expect(body.indexOf("chat_actor_has_room_use(p_room_id)")).toBeGreaterThan(
        roomLockAt,
      );
      expect(body).not.toContain("chat_actor_has_use_any()");

      const firstMembershipMutationAt = matchIndex(
        body,
        /(?:insert into|delete from|update) chat\.room_members/i,
      );
      expect(firstMembershipMutationAt).toBeGreaterThan(roomLockAt);
    }

    for (const name of ["chat_remove_member", "chat_leave_room"]) {
      const body = functionBody(name);
      expectRoomBeforeCallLock(body);
      expect(body).toMatch(/order by\s+c\.id[\s\S]*for update/i);
    }
  });

  it("cleans active calls before remove-member and self-leave membership deletion", () => {
    const remove = functionBody("chat_remove_member");
    const selfLeave = functionBody("chat_leave_room");

    expect(sql).toMatch(
      /drop function if exists public\.chat_remove_member\(uuid, uuid\);[\s\S]*create or replace function public\.chat_remove_member/i,
    );
    expect(remove).toMatch(
      /returns table\s*\(\s*room_id uuid,\s*livekit_room text\s*\)/i,
    );
    expect(remove).toContain("dm_locked");
    expect(remove).toContain("last_member");
    expect(remove).toMatch(
      /select c\.id,\s*c\.initiated_by,\s*c\.livekit_room[\s\S]*status in\s*\(\s*'ringing'\s*,\s*'active'\s*\)[\s\S]*for update/i,
    );
    expect(remove).toMatch(
      /update chat\.call_participants[\s\S]*state\s*=\s*case[\s\S]*'invited'[\s\S]*'missed'[\s\S]*'left'/i,
    );
    expect(remove).toMatch(
      /cp\.user_id\s*=\s*p_user_id[\s\S]*cp\.state\s+in\s*\(\s*'invited'\s*,\s*'joined'\s*\)/i,
    );
    expect(remove).not.toMatch(/cp\.user_id\s*=\s*v_uid/i);
    expect(remove).toMatch(
      /if exists\s*\([\s\S]*cp\.call_id\s*=\s*v_call\.id[\s\S]*cp\.user_id\s*=\s*p_user_id[\s\S]*\)\s*then[\s\S]*v_livekit_room\s*:=\s*v_call\.livekit_room[\s\S]*insert into chat\.livekit_removal_queue/i,
    );
    const anyStateTarget = remove.match(
      /if exists\s*\([\s\S]*?cp\.user_id\s*=\s*p_user_id[\s\S]*?\)\s*then/i,
    )?.[0] ?? "";
    expect(anyStateTarget).not.toMatch(/cp\.state/i);
    expect(remove.indexOf("insert into chat.livekit_removal_queue")).toBeLessThan(
      remove.indexOf("delete from chat.room_members"),
    );
    expect(remove).toMatch(/delete from chat\.room_members/i);
    expect(remove).toMatch(
      /return query\s+select p_room_id,\s*v_livekit_room/i,
    );
    expect(remove.match(/chat_call_emit_event/gi)).toHaveLength(1);

    expect(selfLeave).toMatch(
      /update chat\.call_participants[\s\S]*state\s*=\s*case[\s\S]*'invited'[\s\S]*'missed'[\s\S]*'left'/i,
    );
    expect(selfLeave).toMatch(
      /state\s*=\s*'missed'[\s\S]*state\s*=\s*'invited'/i,
    );
    expect(selfLeave).toMatch(
      /status\s*=\s*'ended'[\s\S]*ended_reason\s*=\s*'last_participant_left_room'/i,
    );
    expect(selfLeave.match(/chat_call_emit_event/gi)).toHaveLength(1);
    expect(selfLeave.indexOf("chat_call_emit_event")).toBeLessThan(
      selfLeave.indexOf("delete from chat.room_members"),
    );
  });

  it("authorizes joined webhooks and keeps transitions service-role-only", () => {
    for (const name of [
      "chat_call_webhook_participant_joined",
      "chat_call_webhook_participant_left",
    ]) {
      const body = functionBody(name);
      expect(body).toMatch(
        /p_livekit_room text,\s*p_user_id uuid[\s\S]*set search_path = pg_catalog, public, chat/i,
      );
      expect(body).toMatch(/c\.livekit_room\s*=\s*p_livekit_room/i);
      expect(body).toMatch(/cp\.user_id\s*=\s*p_user_id/i);
      expect(body).toMatch(/for update/i);
    }

    const joined = functionBody("chat_call_webhook_participant_joined");
    expectRoomBeforeCallLock(joined);
    expect(joined).toMatch(/returns boolean/i);
    expect(joined).toMatch(
      /from chat\.room_members rm[\s\S]*join chat\.room_tenants rt[\s\S]*rm\.user_id\s*=\s*p_user_id[\s\S]*chat_user_has_use\s*\(\s*p_user_id\s*,\s*rt\.tenant_id\s*\)/i,
    );
    expect(joined).toMatch(
      /cp\.user_id\s*=\s*p_user_id[\s\S]*cp\.state\s*=\s*'joined'/i,
    );
    expect(joined).toMatch(
      /if not v_authorized then[\s\S]*insert into chat\.livekit_removal_queue/i,
    );
    expect(joined).not.toContain("participant_room_forbidden");
    expect(joined).not.toMatch(/update chat\.call_participants/i);

    for (const name of [
      "chat_call_webhook_participant_left",
      "chat_call_webhook_room_finished",
    ]) {
      expectRoomBeforeCallLock(functionBody(name));
    }

    const roomFinished = functionBody("chat_call_webhook_room_finished");
    expect(roomFinished).toMatch(/c\.livekit_room\s*=\s*p_livekit_room/i);
    expect(roomFinished).toMatch(
      /state\s*=\s*case[\s\S]*'invited'\s+then\s+'missed'[\s\S]*else\s+'left'/i,
    );
    expect(roomFinished.match(/chat_call_emit_event/gi)).toHaveLength(1);

    const serviceFunctions = [
      "chat_call_webhook_room_finished\\(text, text\\)",
      "chat_call_webhook_participant_joined\\(text, uuid\\)",
      "chat_call_webhook_participant_left\\(text, uuid\\)",
    ];
    for (const signature of serviceFunctions) {
      expect(sql).toMatch(
        new RegExp(
          `revoke all on function public\\.${signature}\\s+from public, anon, authenticated`,
          "i",
        ),
      );
      expect(sql).toMatch(
        new RegExp(
          `grant execute on function public\\.${signature}\\s+to service_role`,
          "i",
        ),
      );
      expect(sql).not.toMatch(
        new RegExp(
          `grant execute on function public\\.${signature}\\s+to authenticated`,
          "i",
        ),
      );
    }
  });

  it("defines a service-role-only durable LiveKit removal queue API", () => {
    const listDue = functionBody("chat_livekit_removal_list_due");
    const ack = functionBody("chat_livekit_removal_ack");
    const retry = functionBody("chat_livekit_removal_retry");

    expect(listDue).toMatch(
      /returns table\s*\(\s*livekit_room text,\s*user_id uuid,\s*attempts integer\s*\)/i,
    );
    expect(listDue).toMatch(/for update skip locked/i);
    expect(listDue).toMatch(/next_attempt_at\s*<=\s*now\(\)/i);
    expect(ack).toMatch(
      /delete from chat\.livekit_removal_queue[\s\S]*livekit_room\s*=\s*p_livekit_room[\s\S]*user_id\s*=\s*p_user_id/i,
    );
    expect(retry).toMatch(
      /attempts\s*=\s*q\.attempts\s*\+\s*1[\s\S]*least\s*\(\s*300/i,
    );
    expect(retry).toMatch(
      /last_error_code\s*=\s*case[\s\S]*'unavailable'[\s\S]*'timeout'[\s\S]*else 'livekit'/i,
    );

    for (const signature of [
      "chat_livekit_removal_list_due\\(integer\\)",
      "chat_livekit_removal_ack\\(text, uuid\\)",
      "chat_livekit_removal_retry\\(text, uuid, text\\)",
    ]) {
      expect(sql).toMatch(
        new RegExp(
          `revoke all on function public\\.${signature}\\s+from public, anon, authenticated`,
          "i",
        ),
      );
      expect(sql).toMatch(
        new RegExp(
          `grant execute on function public\\.${signature}\\s+to service_role`,
          "i",
        ),
      );
      expect(sql).not.toMatch(
        new RegExp(
          `grant execute on function public\\.${signature}\\s+to authenticated`,
          "i",
        ),
      );
    }
  });

  it("revokes table access, drops legacy RPCs, and grants only user RPCs", () => {
    expect(sql).toMatch(
      /revoke all on table chat\.calls,\s*chat\.call_participants\s+from public, anon, authenticated/i,
    );
    for (const signature of [
      "chat_call_start\\(uuid\\)",
      "chat_call_accept\\(uuid\\)",
      "chat_call_reject\\(uuid\\)",
      "chat_call_hangup\\(uuid\\)",
      "chat_call_fail\\(uuid, text\\)",
    ]) {
      expect(sql).toMatch(
        new RegExp(`drop function if exists public\\.${signature}`, "i"),
      );
    }
    for (const signature of [
      "chat_call_start\\(uuid, text\\)",
      "chat_call_join\\(uuid\\)",
      "chat_call_decline\\(uuid\\)",
      "chat_call_leave\\(uuid\\)",
      "chat_call_end_for_all\\(uuid\\)",
      "chat_call_heartbeat\\(uuid\\)",
      "chat_call_fail\\(uuid, text\\)",
      "chat_call_expire_ringing\\(\\)",
      "chat_call_incoming\\(\\)",
      "chat_call_get\\(uuid\\)",
      "chat_call_active_room_name\\(uuid\\)",
    ]) {
      expect(sql).toMatch(
        new RegExp(
          `grant execute on function public\\.${signature}\\s+to authenticated`,
          "i",
        ),
      );
    }
    expect(sql).toMatch(
      /grant execute on function public\.chat_(?:add_member|remove_member)\(uuid, uuid\)\s+to authenticated/i,
    );
    expect(sql).toMatch(
      /grant execute on function public\.chat_leave_room\(uuid\)\s+to authenticated/i,
    );
    expect(sql).toMatch(/notify\s+pgrst,\s*'reload schema';\s*commit;/i);
  });
});
