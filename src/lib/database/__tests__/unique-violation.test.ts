import { describe, expect, it } from "vitest";
import { isUniqueConstraintError } from "../unique-violation";

describe("isUniqueConstraintError", () => {
  it("erkennt Postgres 23505", () => {
    expect(isUniqueConstraintError({ code: "23505", message: "x" })).toBe(true);
  });

  it("erkennt PostgREST-Texte", () => {
    expect(isUniqueConstraintError({ message: "duplicate key value violates unique constraint" })).toBe(
      true,
    );
    expect(isUniqueConstraintError({ message: "missing_fields" })).toBe(false);
  });
});
