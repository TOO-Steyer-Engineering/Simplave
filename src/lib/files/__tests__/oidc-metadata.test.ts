import { describe, expect, it } from "vitest";

import { buildOpenIdConfiguration } from "../oidc-metadata";

describe("buildOpenIdConfiguration", () => {
  const doc = buildOpenIdConfiguration("https://erp.example");

  it("nennt den Aussteller ohne abschließenden Schrägstrich", () => {
    expect(doc.issuer).toBe("https://erp.example");
  });

  it("verweist auf JWKS und userinfo unterhalb von /api/files", () => {
    expect(doc.jwks_uri).toBe("https://erp.example/api/files/oidc/jwks.json");
    expect(doc.userinfo_endpoint).toBe("https://erp.example/api/files/oidc/userinfo");
  });

  it("kündigt nur RS256 an", () => {
    expect(doc.id_token_signing_alg_values_supported).toEqual(["RS256"]);
  });

  it("entfernt einen übergebenen abschließenden Schrägstrich", () => {
    expect(buildOpenIdConfiguration("https://erp.example/").issuer).toBe("https://erp.example");
    expect(buildOpenIdConfiguration("https://erp.example///").issuer).toBe("https://erp.example");
  });

  it("normalisiert sonst nichts am Aussteller", () => {
    // Am laufenden oCIS gemessen: der Issuer wird byte-exakt verglichen, nicht
    // einmal die Gross-/Kleinschreibung des Wirtsnamens wird angeglichen. Wer
    // hier zusaetzlich normalisiert, erzeugt eine zweite Wahrheit neben dem
    // iss-Claim des Tokens -- Symptom waere ein 401 ohne erkennbaren Grund.
    for (const configured of [
      "https://ERP.example",
      "http://easyerp.localhost:8035",
      "https://erp.example/basis",
    ]) {
      expect(buildOpenIdConfiguration(configured).issuer, configured).toBe(configured);
    }
  });
});
