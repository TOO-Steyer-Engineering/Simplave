import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "database/migrations/20260907150000_tenant_join_requests.sql"),
  "utf8",
);

function fn(name: string): string {
  const matches = [
    ...sql.matchAll(
      new RegExp(`create or replace function public\\.${name}[\\s\\S]*?\\$\\$;`, "gi"),
    ),
  ];
  return matches.at(-1)?.[0] ?? "";
}

describe("tenant_join_requests migration", () => {
  it("legt Tabelle, Unique-pending und RLS ohne Client-Policies an", () => {
    expect(sql).toContain("create table if not exists public.tenant_join_requests");
    expect(sql).toContain("tenant_join_requests_one_pending");
    expect(sql).toMatch(/where status = 'pending'/);
    expect(sql).toContain("enable row level security");
    expect(sql).toMatch(/revoke all on (table )?public\.tenant_join_requests/i);
    expect(sql).not.toMatch(/create policy \w+ on public\.tenant_join_requests/i);
  });

  it("listet Installationsfirmen ohne has_permission und ohne Gate leer", () => {
    const body = fn("list_install_tenants_for_join");
    expect(body).toContain("actor_can_list_install_tenants");
    expect(body).not.toContain("has_permission(");
    expect(body).toContain("pending_request_id");
    expect(body).toContain("return");
  });

  it("request_tenant_join prüft Mitgliedschaft und Pending", () => {
    const body = fn("request_tenant_join");
    expect(body).toContain("already_member");
    expect(body).toContain("join_request_forbidden");
    expect(body).toContain("already_pending");
  });

  it("list_pending_tenant_join_requests gate't per Mandanten-Admin", () => {
    const body = fn("list_pending_tenant_join_requests");
    expect(body).toContain("is_tenant_join_admin");
    expect(body).toContain("return");
  });

  it("cancel_tenant_join_request erlaubt nur dem Anfragenden", () => {
    const body = fn("cancel_tenant_join_request");
    expect(body).toContain("not_requester");
  });

  it("nimmt nur pending des aktuellen Mandanten an und schreibt user_roles", () => {
    const body = fn("accept_tenant_join_request");
    expect(body).toContain("is_tenant_join_admin");
    expect(body).toContain("current_tenant_id()");
    expect(body).toContain("insert into public.user_roles");
    expect(body).toContain("already_decided");
    expect(body).toContain("role_not_found");
    expect(body).toContain("not_target_admin");
    expect(body).toContain("from public.user_roles");
    expect(body).not.toContain("active_tenant_id");
  });

  it("grantet nur die sechs öffentlichen RPCs an authenticated", () => {
    expect(sql).toContain("grant execute on function public.list_install_tenants_for_join()");
    expect(sql).toContain("grant execute on function public.request_tenant_join(uuid)");
    expect(sql).toContain("grant execute on function public.cancel_tenant_join_request(uuid)");
    expect(sql).toContain("grant execute on function public.list_pending_tenant_join_requests()");
    expect(sql).toContain(
      "grant execute on function public.accept_tenant_join_request(uuid, uuid)",
    );
    expect(sql).toContain("grant execute on function public.reject_tenant_join_request(uuid)");
    expect(sql).not.toMatch(
      /grant execute on function public\.actor_can_list_install_tenants/i,
    );
    expect(sql).not.toMatch(/grant execute on function public\.is_tenant_join_admin/i);
  });
});
