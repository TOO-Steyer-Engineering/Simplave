import { describe, expect, it } from "vitest";
import {
  buildQueryPersistStorageKey,
  isPersistableQuery,
} from "@/lib/query/persist-allowlist";

describe("persist-allowlist", () => {
  it("allows light mail / projects / tasks / notes list metadata", () => {
    expect(isPersistableQuery({ queryKey: ["mail", "t1", "accounts"] })).toBe(true);
    expect(isPersistableQuery({ queryKey: ["mail", "t1", "messages", {}] })).toBe(false);
    expect(isPersistableQuery({ queryKey: ["projects", "t1", "list", {}] })).toBe(true);
    expect(isPersistableQuery({ queryKey: ["tasks", "t1", "list", null] })).toBe(true);
    expect(isPersistableQuery({ queryKey: ["notes", "t1", "folders"] })).toBe(true);
    expect(isPersistableQuery({ queryKey: ["notes", "t1", "list"] })).toBe(false);
  });

  it("blocks bodies, finance/hr persist, and unknown domains", () => {
    expect(isPersistableQuery({ queryKey: ["mail", "t1", "message", "m1"] })).toBe(false);
    expect(isPersistableQuery({ queryKey: ["notes", "t1", "note", "n1"] })).toBe(false);
    expect(isPersistableQuery({ queryKey: ["projects", "t1", "detail", "p1"] })).toBe(false);
    expect(isPersistableQuery({ queryKey: ["finance", "t1", "invoices"] })).toBe(false);
    expect(isPersistableQuery({ queryKey: ["hr", "t1", "employees", {}] })).toBe(false);
  });

  it("scopes storage keys by user and tenant", () => {
    expect(buildQueryPersistStorageKey("u1", "t1")).toBe("easyerp.react-query.v1:u1:t1");
  });
});
