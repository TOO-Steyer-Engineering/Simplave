import { describe, expect, it } from "vitest";
import { mapFinanceDocumentInsertError } from "../finance-document-insert-error";

describe("mapFinanceDocumentInsertError", () => {
  it("mappt doppelte Belegnummern", () => {
    expect(mapFinanceDocumentInsertError({ code: "23505", message: "duplicate key" })).toBe(
      "duplicate_number",
    );
  });

  it("mappt fehlende Währung im Katalog", () => {
    expect(
      mapFinanceDocumentInsertError({
        code: "23503",
        message: 'insert or update on table "offers" violates foreign key constraint "offers_currency_code_fkey"',
      }),
    ).toBe("invalid_currency");
  });

  it("fällt sonst auf creation_failed zurück", () => {
    expect(mapFinanceDocumentInsertError({ code: "42501", message: "permission denied" })).toBe(
      "creation_failed",
    );
    expect(mapFinanceDocumentInsertError(null)).toBe("creation_failed");
  });
});
