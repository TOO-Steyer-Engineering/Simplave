import { describe, expect, it } from "vitest";

import {
  designbookThemeFromCookie,
  ensureDesignbookPenpotProfile,
  normalizeDesignbookName,
} from "@/lib/designbook/penpot-profile";

function fakeDb(existing: boolean) {
  const calls: { sql: string; params: unknown[] }[] = [];
  let step = 0;
  return {
    calls,
    async query(sql: string, params: unknown[] = []) {
      calls.push({ sql, params });
      if (sql.includes("from profile")) {
        return { rows: existing ? [{ id: "profile-1" }] : [] };
      }
      if (sql.startsWith("insert into team")) return { rows: [{ id: "team-1" }] };
      if (sql.startsWith("insert into project")) return { rows: [{ id: "project-1" }] };
      if (sql.startsWith("insert into profile")) {
        step += 1;
        return { rows: [{ id: "profile-new" }] };
      }
      return { rows: [] };
    },
  };
}

describe("Penpot-Profil aus Simplave", () => {
  it("normalisiert den Namen", () => {
    expect(normalizeDesignbookName("  Max   Mustermann  ")).toBe("Max Mustermann");
  });

  it("liest Hellmodus, ausser das Cookie ist dark", () => {
    expect(designbookThemeFromCookie(null)).toBe("light");
    expect(designbookThemeFromCookie("easyerp.theme=dark")).toBe("dark");
    expect(designbookThemeFromCookie("a=1; easyerp.theme=light; other=1")).toBe("light");
  });

  it("legt Team, Entwurf und Profil mit dem Simplave-Namen an", async () => {
    const db = fakeDb(false);
    const result = await ensureDesignbookPenpotProfile(db, {
      email: "Ada@Example.test",
      name: "Ada Lovelace",
      theme: "light",
    });
    expect(result).toBe("created");
    const insert = db.calls.find((call) => call.sql.startsWith("insert into profile"));
    expect(insert?.params[0]).toBe("Ada Lovelace");
    expect(insert?.params[1]).toBe("ada@example.test");
    expect(insert?.params[2]).toBe("light");
    expect(db.calls.some((call) => call.sql === "commit")).toBe(true);
  });

  it("schreibt den Namen in ein bestehendes Profil", async () => {
    const db = fakeDb(true);
    const result = await ensureDesignbookPenpotProfile(db, {
      email: "ada@example.test",
      name: "Ada Lovelace",
      theme: "dark",
    });
    expect(result).toBe("updated");
    const update = db.calls.find((call) => call.sql.startsWith("update profile"));
    expect(update?.params[2]).toBe("dark");
    expect(db.calls.some((call) => call.sql.startsWith("insert into profile"))).toBe(false);
  });
});
