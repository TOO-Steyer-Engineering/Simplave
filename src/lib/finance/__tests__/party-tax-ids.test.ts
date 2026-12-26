/** @vitest-environment node */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildPartyTaxWriteColumns,
  legacyVatTaxFromSlots,
  resolveTaxSemanticValue,
  validatePartyTaxIds,
} from "../party-tax-ids";
import * as taxIdProfile from "../party-tax-id-profile";

describe("party tax ids", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("write-through maps slot1/2", () => {
    expect(
      legacyVatTaxFromSlots({
        tax_domicile_country_code: "DE",
        tax_id_1: "DE123",
        tax_id_2: "12/345",
        tax_id_3: null,
        tax_id_4: null,
      }),
    ).toEqual({ vat_id: "DE123", tax_number: "12/345" });
  });

  it("requires DE vat when override required", () => {
    const r = validatePartyTaxIds(
      "DE",
      {
        tax_domicile_country_code: "DE",
        tax_id_1: "",
        tax_id_2: null,
        tax_id_3: null,
        tax_id_4: null,
      },
      [{ slot: 1, requiredOverride: true }],
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.field).toBe("tax_id_1");
      expect(r.messageKey).toBeTruthy();
    }
  });

  it("rejects pattern mismatch when pattern set on slot def", () => {
    vi.spyOn(taxIdProfile, "resolveEffectiveTaxIdProfile").mockReturnValue({
      countryCode: "DE",
      slots: [
        {
          slot: 1,
          semanticKey: "vat",
          labelI18nKey: "financeParty.taxSlots.vat",
          pattern: "^DE\\d+$",
          enabled: true,
        },
      ],
    });

    const bad = validatePartyTaxIds(
      "DE",
      {
        tax_domicile_country_code: "DE",
        tax_id_1: "BAD",
        tax_id_2: null,
        tax_id_3: null,
        tax_id_4: null,
      },
      [],
    );
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.field).toBe("tax_id_1");
      expect(bad.messageKey).toBe("financeParty.taxIds.patternInvalid");
    }

    const good = validatePartyTaxIds(
      "DE",
      {
        tax_domicile_country_code: "DE",
        tax_id_1: "DE123",
        tax_id_2: null,
        tax_id_3: null,
        tax_id_4: null,
      },
      [],
    );
    expect(good.ok).toBe(true);
  });

  it("resolves customer.tax.vat from DE slot1", () => {
    expect(
      resolveTaxSemanticValue(
        "customer",
        "vat",
        "DE",
        {
          tax_domicile_country_code: "DE",
          tax_id_1: "DE9",
          tax_id_2: null,
          tax_id_3: null,
          tax_id_4: null,
        },
        [],
      ),
    ).toBe("DE9");
  });

  it("resolves SK vat from slot3", () => {
    expect(
      resolveTaxSemanticValue(
        "vendor",
        "vat",
        "SK",
        {
          tax_domicile_country_code: "SK",
          tax_id_1: "ICO",
          tax_id_2: "DIC",
          tax_id_3: "SK123",
          tax_id_4: null,
        },
        [],
      ),
    ).toBe("SK123");
  });

  it("buildPartyTaxWriteColumns syncs vat_id and tax_number", () => {
    const r = buildPartyTaxWriteColumns(
      {
        tax_domicile_country_code: "DE",
        tax_id_1: "DE1",
        tax_id_2: "X",
        tax_id_3: null,
        tax_id_4: null,
      },
      [],
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.columns.vat_id).toBe("DE1");
      expect(r.columns.tax_number).toBe("X");
      expect(r.columns.tax_id_1).toBe("DE1");
      expect(r.columns.tax_domicile_country_code).toBe("DE");
    }
  });

  it("buildPartyTaxWriteColumns returns error when required missing", () => {
    const r = buildPartyTaxWriteColumns(
      {
        tax_domicile_country_code: "DE",
        tax_id_1: "",
        tax_id_2: null,
        tax_id_3: null,
        tax_id_4: null,
      },
      [{ slot: 1, requiredOverride: true }],
    );
    expect(r.ok).toBe(false);
  });
});
