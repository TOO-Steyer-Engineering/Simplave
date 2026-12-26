import { describe, expect, it } from "vitest";
import {
  applySignatureFieldOverrides,
  buildSignaturePlaceholders,
  mapSignatureCompany,
  mapSignatureOverrides,
  signaturePlaceholderChipLabel,
  type SignatureContext,
} from "@/lib/mail/signature-placeholders";

function ctx(partial: Partial<SignatureContext> = {}): SignatureContext {
  return {
    profile: { displayName: "demo", email: "demo@nordbau.example", avatarUrl: null },
    employee: null,
    departmentName: null,
    overrides: null,
    company: null,
    brand: { logoUrl: null, primaryColor: null },
    ...partial,
  };
}

describe("buildSignaturePlaceholders", () => {
  it("nutzt den HR-Namen vor dem Anzeigenamen des Profils", () => {
    const p = buildSignaturePlaceholders(
      ctx({
        employee: { firstName: "Sandra", lastName: "Hoffmann", jobTitle: null, phone: null },
      }),
    );
    expect(p["user.name"]).toBe("Sandra Hoffmann");
    expect(p["user.firstName"]).toBe("Sandra");
    expect(p["user.lastName"]).toBe("Hoffmann");
  });

  it("faellt ohne HR-Datensatz auf den Anzeigenamen zurueck", () => {
    const p = buildSignaturePlaceholders(ctx());
    expect(p["user.name"]).toBe("demo");
    expect(p["user.firstName"]).toBe("");
  });

  // Schichtung: Korrektur gewinnt ueber HR, HR ueber Profil.
  it("laesst das Korrekturfeld den HR-Wert ueberschreiben", () => {
    const p = buildSignaturePlaceholders(
      ctx({
        employee: { firstName: "S", lastName: "H", jobTitle: "Bauleiterin", phone: "030-1" },
        overrides: { jobTitle: "Projektleiterin", department: null, phone: null, mobile: null },
      }),
    );
    expect(p["user.jobTitle"]).toBe("Projektleiterin");
    expect(p["user.phone"]).toBe("030-1");
  });

  it("liefert leere Zeichenketten statt undefined fuer fehlende Werte", () => {
    const p = buildSignaturePlaceholders(ctx());
    expect(p["user.jobTitle"]).toBe("");
    expect(p["user.mobile"]).toBe("");
    expect(p["company.vatId"]).toBe("");
  });

  // mobile existiert in hr_core_employees NICHT — nur als Korrekturfeld.
  it("kennt mobile ausschliesslich als Korrekturfeld", () => {
    const p = buildSignaturePlaceholders(
      ctx({ overrides: { jobTitle: null, department: null, phone: null, mobile: "0170-2" } }),
    );
    expect(p["user.mobile"]).toBe("0170-2");
  });

  it("nimmt die Abteilung aus departments, sofern nicht korrigiert", () => {
    const p = buildSignaturePlaceholders(ctx({ departmentName: "Tiefbau" }));
    expect(p["user.department"]).toBe("Tiefbau");
  });

  // Regression: ein blinder `as`-Cast der DB-Zeile liess job_title -> jobTitle
  // ins Leere laufen, sodass die Positions-Korrektur wirkungslos blieb,
  // waehrend department/phone/mobile (gleiche Schreibweise) funktionierten.
  it("uebernimmt die Positions-Korrektur aus der DB-Zeile", () => {
    const p = buildSignaturePlaceholders(
      ctx({
        employee: { firstName: "S", lastName: "H", jobTitle: "Kaufmännische Leitung", phone: null },
        overrides: mapSignatureOverrides({
          job_title: "Projektleiterin",
          department: null,
          phone: null,
          mobile: "0170 1",
        }),
      }),
    );
    expect(p["user.jobTitle"]).toBe("Projektleiterin");
    expect(p["user.mobile"]).toBe("0170 1");
  });

  it("gibt brand.logoUrl aus dem Kontext durch", () => {
    const p = buildSignaturePlaceholders(
      ctx({
        brand: { logoUrl: "https://app.example.test/api/branding/logo/t", primaryColor: "#111827" },
      }),
    );
    expect(p["brand.logoUrl"]).toBe("https://app.example.test/api/branding/logo/t");
  });

  it("gibt user.avatarUrl aus dem Profil durch", () => {
    const p = buildSignaturePlaceholders(
      ctx({
        profile: {
          displayName: "demo",
          email: "demo@nordbau.example",
          avatarUrl: "https://app.example.test/api/users/avatar/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        },
      }),
    );
    expect(p["user.avatarUrl"]).toBe(
      "https://app.example.test/api/users/avatar/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    );
  });

  it("liefert leer ohne Profilfoto", () => {
    expect(buildSignaturePlaceholders(ctx())["user.avatarUrl"]).toBe("");
  });

  it("bildet die Firmenfelder ab", () => {
    const p = buildSignaturePlaceholders(
      ctx({
        company: {
          name: "Nordbau Demo",
          legalForm: "GmbH",
          street: "Hafenstr. 1",
          zip: "20359",
          city: "Hamburg",
          country: "DE",
          register: "Amtsgericht Hamburg HRB 12345",
          registrationNo: "HRB 12345",
          vatId: "DE123456789",
          businessId: null,
        },
      }),
    );
    expect(p["company.name"]).toBe("Nordbau Demo");
    expect(p["company.vatId"]).toBe("DE123456789");
    expect(p["company.register"]).toBe("Amtsgericht Hamburg HRB 12345");
  });

  it("nimmt den Mandantennamen vor dem Rechtstraeger-Namen", () => {
    const mapped = mapSignatureCompany(
      {
        name: "Example Company LLP",
        legal_form_code: "TOO",
        legal_form_other: null,
        country: "KZ",
        address_street: "Microdistrict Musterstraße 1 33",
        address_zip: "10115",
        address_city: "Musterstadt",
        address_country: "DE",
        commercial_register: null,
        registration_no: null,
        vat_id: null,
        business_id: "000000000000",
      },
      {
        country: "KZ",
        postal_code: "10115",
        city: "Musterstadt",
        street: "Microdistrict Musterstraße 1",
      },
      { companyName: "Example Company", legalName: "Engineering" },
    );
    const p = buildSignaturePlaceholders(ctx({ company: mapped }));
    expect(p["company.name"]).toBe("Example Company");
  });

  it("nimmt HQ und Jurisdiktion vor veraltetem address_country", () => {
    const mapped = mapSignatureCompany(
      {
        name: "Example Company LLP",
        legal_form_code: "TOO",
        legal_form_other: null,
        country: "KZ",
        address_street: "Microdistrict Musterstraße 1 33",
        address_zip: "10115",
        address_city: "Musterstadt",
        address_country: "DE",
        commercial_register: null,
        registration_no: null,
        vat_id: null,
        business_id: "000000000000",
      },
      {
        country: "KZ",
        postal_code: "10115",
        city: "Musterstadt",
        street: "Microdistrict Musterstraße 1",
      },
    );
    const p = buildSignaturePlaceholders(ctx({ company: mapped }));
    expect(p["company.country"]).toBe("KZ");
  });

  it("nutzt country statt leerem address_country", () => {
    const mapped = mapSignatureCompany(
      {
        name: "Nordbau Demo",
        legal_form_code: "GmbH",
        legal_form_other: null,
        country: "DE",
        address_street: null,
        address_zip: null,
        address_city: null,
        address_country: null,
        commercial_register: null,
        registration_no: "HRB 12345",
        vat_id: "DE123456789",
        business_id: "BIN-123456",
      },
      null,
    );
    const p = buildSignaturePlaceholders(ctx({ company: mapped }));
    expect(p["company.country"]).toBe("DE");
    expect(p["company.registrationNo"]).toBe("HRB 12345");
    expect(p["company.vatId"]).toBe("DE123456789");
    expect(p["company.businessId"]).toBe("BIN-123456");
  });

  it("faellt auf den Hauptsitz zurueck, wenn die Sitzadresse am Rechtstraeger fehlt", () => {
    const mapped = mapSignatureCompany(
      {
        name: "Nordbau Demo",
        legal_form_code: "GmbH",
        legal_form_other: null,
        country: "DE",
        address_street: null,
        address_zip: null,
        address_city: null,
        address_country: null,
        commercial_register: "Amtsgericht Hamburg",
        registration_no: "HRB 12345",
        vat_id: "DE123456789",
        business_id: null,
      },
      {
        country: "DE",
        postal_code: "22763",
        city: "Hamburg",
        street: "Elbchaussee 142",
      },
    );
    const p = buildSignaturePlaceholders(ctx({ company: mapped }));
    expect(p["company.street"]).toBe("Elbchaussee 142");
    expect(p["company.zip"]).toBe("22763");
    expect(p["company.city"]).toBe("Hamburg");
    expect(p["company.country"]).toBe("DE");
  });
});

describe("signaturePlaceholderChipLabel", () => {
  const placeholders = {
    "user.name": "Max Mustermann",
    "user.mobile": "",
    "brand.logoUrl": "https://app.example.test/api/branding/logo/very-long-tenant-id",
  };

  it("zeigt den Platzhalter-Token, solange Werte ausgeblendet sind", () => {
    expect(signaturePlaceholderChipLabel("user.name", placeholders, false)).toBe("{{user.name}}");
  });

  it("zeigt den aufgeloesten Wert, sobald Werte eingeblendet sind", () => {
    expect(signaturePlaceholderChipLabel("user.name", placeholders, true)).toBe("Max Mustermann");
  });

  it("zeigt einen Gedankenstrich fuer leere Werte", () => {
    expect(signaturePlaceholderChipLabel("user.mobile", placeholders, true)).toBe("—");
  });

  it("kuerzt lange Werte, damit die Chips lesbar bleiben", () => {
    const label = signaturePlaceholderChipLabel("brand.logoUrl", placeholders, true);
    expect(label.length).toBeLessThan(placeholders["brand.logoUrl"].length);
    expect(label.endsWith("…")).toBe(true);
  });
});

describe("applySignatureFieldOverrides", () => {
  const base = {
    "user.name": "Max Mustermann",
    "user.jobTitle": "Gespeichert",
    "user.department": "Office",
    "user.phone": "111",
    "user.mobile": "222",
  };
  const hrDefaults = { jobTitle: "HR-Titel", department: "HR-Abt", phone: "030" };

  it("setzt Tipp-Werte an die Stelle der gespeicherten Korrekturen", () => {
    const next = applySignatureFieldOverrides(
      base,
      { jobTitle: "Geschaeftsfuehrung", department: "", phone: "", mobile: "+7707" },
      hrDefaults,
    );
    expect(next["user.jobTitle"]).toBe("Geschaeftsfuehrung");
    expect(next["user.department"]).toBe("HR-Abt");
    expect(next["user.phone"]).toBe("030");
    expect(next["user.mobile"]).toBe("+7707");
    expect(next["user.name"]).toBe("Max Mustermann");
  });
});
