import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "database/migrations/20260910120000_global_search_documents.sql"),
  "utf8",
);

const v2Sql = readFileSync(
  resolve(process.cwd(), "database/migrations/20260911120000_global_search_documents_v2.sql"),
  "utf8",
);

const v3Sql = readFileSync(
  resolve(process.cwd(), "database/migrations/20260915120000_global_search_project_scope.sql"),
  "utf8",
);

describe("global-search migration", () => {
  it("legt Schema, Tabelle, RPC und Trigger an", () => {
    expect(sql).toMatch(/create schema if not exists search/i);
    expect(sql).toMatch(/create table if not exists search\.documents/i);
    expect(sql).toMatch(/search_tsv/i);
    expect(sql).toMatch(/create or replace function search\.search_documents/i);
    expect(sql).toMatch(/websearch_to_tsquery/i);
    expect(sql).toMatch(/on public\.projects/i);
    expect(sql).toMatch(/is_active is distinct from true/i);
    expect(sql).toMatch(/and p\.is_active = true/i);
    expect(sql).toMatch(/on finance\.offers/i);
    expect(sql).toMatch(/on finance\.orders/i);
    expect(sql).toMatch(/on public\.finance_invoices/i);
    expect(sql).toMatch(/on finance\.customers/i);
    expect(sql).toMatch(/on finance\.customer_contacts/i);
    expect(sql).toMatch(/on finance\.vendor_contacts/i);
    expect(sql).toMatch(/insert into search\.documents/i);
  });
});

describe("global-search V2 migration", () => {
  it("erweitert den Kind-Check und synchronisiert neue Listen", () => {
    expect(v2Sql).toMatch(/alter table search\.documents/i);
    expect(v2Sql).toMatch(/documents_entity_kind_check/i);

    const newKinds = [
      "task",
      "lead",
      "opportunity",
      "credit_note",
      "delivery_note",
      "vendor",
      "employee",
      "article",
      "asset",
      "collection",
      "site_log",
      "user",
      "template",
      "workflow",
      "cost_center",
      "location",
      "legal_entity",
      "bank_account",
      "sequence",
    ];

    for (const kind of newKinds) {
      expect(v2Sql).toContain(`'${kind}'`);
      expect(v2Sql).toMatch(
        new RegExp(`create or replace function search\\.sync_${kind}_document`, "i"),
      );
      expect(v2Sql).toMatch(
        new RegExp(`create trigger search_sync_${kind}_document`, "i"),
      );
    }
  });

  it("schützt Collections und synchronisiert User-Tenant-Mitgliedschaften", () => {
    expect(v2Sql).toMatch(/can_access_work_collection\(d\.entity_id,\s*false\)/i);
    expect(v2Sql).toMatch(/create or replace function search\.search_documents/i);
    expect(v2Sql).toMatch(/create or replace function public\.global_search_suggestions/i);
    expect(v2Sql).toMatch(/create or replace function search\.sync_user_role_document/i);
    expect(v2Sql).toMatch(/search_sync_user_role_document\s+on public\.user_roles/i);
    expect(v2Sql).toMatch(/from public\.user_roles/i);
    expect(v2Sql).toMatch(
      /revoke all on function search\.refresh_user_documents\(uuid\) from public,\s*anon,\s*authenticated/i,
    );
  });

  it("übernimmt die engeren Quell-RLS-Prädikate in Policy und beide Lesepfade", () => {
    expect(v2Sql.match(/hr_core_can_manage\(\)/gi)).toHaveLength(3);
    expect(v2Sql.match(/current_employee_id\(\)/gi)).toHaveLength(3);
    expect(v2Sql.match(/entity_kind not in \('vendor',\s*'delivery_note'\)/gi)).toHaveLength(3);
    expect(v2Sql.match(/has_finance_role\(\)/gi)).toHaveLength(3);
  });

  it("aktualisiert User-Dokumente nur bei suchrelevanten Profiländerungen", () => {
    expect(v2Sql).toMatch(/tg_op = 'UPDATE'[\s\S]*old\.display_name is not distinct from new\.display_name/i);
    expect(v2Sql).toMatch(/old\.email is not distinct from new\.email/i);
    expect(v2Sql).toMatch(/old\.tenant_id is not distinct from new\.tenant_id/i);
    expect(v2Sql).toContain("/settings/access?userId=");
    expect(v2Sql).not.toContain("/settings/access?user=");
  });

  it("verlinkt Artikel-Nummernkreise ohne Finance-404", () => {
    expect(v2Sql).toMatch(
      /when (?:new|n)\.type = 'article' then '\/dashboard\/inventory\/articles'/i,
    );
  });
});

describe("global-search project scope migration", () => {
  it("erweitert Index, RPC und File/Wiki-Sync", () => {
    expect(v3Sql).toMatch(/project_id uuid/i);
    expect(v3Sql).toMatch(/'file'/);
    expect(v3Sql).toMatch(/'wiki_note'/);
    expect(v3Sql).toMatch(/p_project_id/i);
    expect(v3Sql).toMatch(/search\.upsert_file_document/i);
    expect(v3Sql).toMatch(/search\.delete_file_document/i);
    expect(v3Sql).toMatch(/search\.sync_wiki_note_document/i);
    expect(v3Sql).toMatch(/on notes\.note_links/i);
    expect(v3Sql).toMatch(/on notes\.folder_links/i);
    expect(v3Sql).toMatch(/linked_entity_type/i);
  });
});
