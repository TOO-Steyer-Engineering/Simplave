import { describe, expect, it } from "vitest";
import { decideSchemaBaselineInstall } from "@/lib/database/schema-baseline";
import {
  buildDatabasePoolerFallbackUrls,
  normalizeDatabaseUrl,
  splitSqlStatements,
} from "@/lib/database/schema-installer";

describe("normalizeDatabaseUrl", () => {
  it("keeps postgres urls and appends sslmode for supabase hosts", () => {
    expect(
      normalizeDatabaseUrl(
        "postgresql://postgres:secret@db.abc123.supabase.co:5432/postgres",
      ),
    ).toBe(
      "postgresql://postgres:secret@db.abc123.supabase.co:5432/postgres?sslmode=require",
    );
  });

  it("rejects non-postgres protocols", () => {
    expect(() => normalizeDatabaseUrl("https://example.com")).toThrow(
      "Die direkte Datenbankverbindung muss mit postgres:// oder postgresql:// beginnen.",
    );
  });

  it("builds session pooler fallbacks from a direct supabase host", () => {
    const fallbacks = buildDatabasePoolerFallbackUrls(
      "postgresql://postgres:secret@db.abc123.supabase.co:5432/postgres?sslmode=require",
    );

    expect(fallbacks[0]).toBe(
      "postgresql://postgres.abc123:secret@aws-0-us-east-1.pooler.supabase.com:5432/postgres?sslmode=require",
    );
    expect(fallbacks).toContain(
      "postgresql://postgres.abc123:secret@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require",
    );
  });

  it("does not build pooler fallbacks for non-direct hosts", () => {
    expect(
      buildDatabasePoolerFallbackUrls(
        "postgresql://postgres.abc123:secret@aws-0-us-east-1.pooler.supabase.com:5432/postgres",
      ),
    ).toEqual([]);
  });
});

describe("splitSqlStatements", () => {
  it("does not split inside dollar-quoted function bodies", () => {
    const sql = `
      create function public.test_fn()
      returns void
      language plpgsql
      as $$
      begin
        insert into public.audit_log(action) values ('one;two');
      end;
      $$;

      create table public.test_table (
        id uuid primary key
      );
    `;

    expect(splitSqlStatements(sql)).toEqual([
      `
      create function public.test_fn()
      returns void
      language plpgsql
      as $$
      begin
        insert into public.audit_log(action) values ('one;two');
      end;
      $$
    `.trim(),
      `
      create table public.test_table (
        id uuid primary key
      )
    `.trim(),
    ]);
  });

  it("ignores semicolons inside comments and quoted strings", () => {
    const sql = `
      -- comment with ;
      insert into public.messages(body) values ('semi;colon');
      /* block ; comment */
      update public.messages set body = "quoted;identifier";
    `;

    expect(splitSqlStatements(sql)).toEqual([
      `
      -- comment with ;
      insert into public.messages(body) values ('semi;colon')
    `.trim(),
      `
      /* block ; comment */
      update public.messages set body = "quoted;identifier"
    `.trim(),
    ]);
  });
});

describe("decideSchemaBaselineInstall", () => {
  const filename = "20260826000000_schema_baseline.sql";
  const squashedVersions = new Set(["20260112093753", "20260825140000"]);

  it("spielt die Baseline auf einer leeren Datenbank ein", () => {
    expect(
      decideSchemaBaselineInstall({
        filename,
        appliedVersions: new Set(),
        squashedVersions,
      }),
    ).toEqual({ action: "apply" });
  });

  it("überspringt die Baseline, wenn squashe Versionen bereits eingespielt sind", () => {
    expect(
      decideSchemaBaselineInstall({
        filename,
        appliedVersions: new Set(["20260112093753", "20260820120000"]),
        squashedVersions,
      }),
    ).toEqual({ action: "skip_record" });
  });

  it("lehnt eine Baseline auf fremder Historie ab", () => {
    const decision = decideSchemaBaselineInstall({
      filename,
      appliedVersions: new Set(["19990101000000"]),
      squashedVersions,
    });
    expect(decision.action).toBe("reject");
    if (decision.action === "reject") {
      expect(decision.message).toMatch(/migrations_archive/);
    }
  });

  it("behandelt Nicht-Baseline-Dateien als normale Migration", () => {
    expect(
      decideSchemaBaselineInstall({
        filename: "20260826120000_add_column.sql",
        appliedVersions: new Set(["20260825140000"]),
        squashedVersions,
      }),
    ).toEqual({ action: "apply" });
  });
});
