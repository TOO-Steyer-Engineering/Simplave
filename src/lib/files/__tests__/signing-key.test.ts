import { describe, expect, it } from "vitest";
import { createPrivateKey } from "node:crypto";

import { generateFilesSigningKey, publicJwkFromPem } from "../signing-key";

describe("generateFilesSigningKey", () => {
  it("liefert ein verwendbares RSA-Paar mit eigener kid", () => {
    const key = generateFilesSigningKey();
    expect(key.privateKeyPem).toContain("BEGIN PRIVATE KEY");
    expect(key.publicKeyPem).toContain("BEGIN PUBLIC KEY");
    expect(key.kid).toMatch(/^[0-9a-f-]{36}$/);
    expect(() => createPrivateKey(key.privateKeyPem)).not.toThrow();
  });

  it("erzeugt bei jedem Aufruf ein anderes Paar", () => {
    expect(generateFilesSigningKey().privateKeyPem).not.toBe(
      generateFilesSigningKey().privateKeyPem,
    );
  });
});

describe("publicJwkFromPem", () => {
  it("liefert einen RSA-JWK mit Signatur-Metadaten", () => {
    const key = generateFilesSigningKey();
    const jwk = publicJwkFromPem(key.publicKeyPem, key.kid);
    expect(jwk).toMatchObject({ kty: "RSA", use: "sig", alg: "RS256", kid: key.kid });
    expect(typeof jwk.n).toBe("string");
    expect(jwk.e).toBe("AQAB");
    // Der veroeffentlichte Modulus muss der des Paares sein, nicht irgendeiner.
    expect(jwk.n).toBe(createPrivateKey(key.privateKeyPem).export({ format: "jwk" }).n);
  });

  it("nagelt das Signaturverfahren auf RS256 fest", () => {
    const key = generateFilesSigningKey();
    const jwk = publicJwkFromPem(key.publicKeyPem, key.kid);
    // Sicherheitsauflage 8: oCIS fuehrt keine eigene Positivliste erlaubter
    // Verfahren. Fehlt dieses Feld, nimmt es auch RS384, RS512 und PS256 an.
    expect(Object.keys(jwk)).toContain("alg");
    expect(jwk.alg).toBe("RS256");
  });

  it("enthält keinen privaten Bestandteil", () => {
    const key = generateFilesSigningKey();
    const jwk = publicJwkFromPem(key.publicKeyPem, key.kid);
    for (const secret of ["d", "p", "q", "dp", "dq", "qi"]) {
      expect(jwk).not.toHaveProperty(secret);
    }
  });

  it("gibt auch serialisiert keinen privaten Bestandteil preis", () => {
    const key = generateFilesSigningKey();
    const privateJwk = createPrivateKey(key.privateKeyPem).export({ format: "jwk" });
    const secrets = Object.entries(privateJwk).filter(
      ([name]) => !["kty", "n", "e"].includes(name),
    );
    // Ohne diese Zusicherung wuerde die Schleife unten bei leerer Liste
    // stillschweigend bestehen.
    expect(secrets.map(([name]) => name).sort()).toEqual(["d", "dp", "dq", "p", "q", "qi"]);

    const serialized = JSON.stringify(publicJwkFromPem(key.publicKeyPem, key.kid));
    for (const [name, value] of secrets) {
      expect(typeof value, `privater Bestandteil ${name}`).toBe("string");
      expect(serialized, `privater Bestandteil ${name}`).not.toContain(value as string);
    }
    expect(serialized).not.toContain("PRIVATE KEY");
  });
});
