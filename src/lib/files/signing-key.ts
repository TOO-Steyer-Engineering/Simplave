/**
 * Signaturschluessel des EasyERP-eigenen OIDC-Anbieters (Dateiablage).
 *
 * Bewusst ohne zusaetzliches Krypto-Paket: Node kann RS256 signieren und
 * oeffentliche Schluessel direkt als JWK exportieren. Dieselbe Haltung wie in
 * src/lib/mail/crypto.ts -- der Schluessel liegt in data/runtime-config.json,
 * der private Teil verlaesst den Server nie.
 */
import { createPublicKey, generateKeyPairSync, randomUUID } from "node:crypto";

export function generateFilesSigningKey(): {
  privateKeyPem: string;
  publicKeyPem: string;
  kid: string;
} {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  return { privateKeyPem: privateKey, publicKeyPem: publicKey, kid: randomUUID() };
}

/**
 * `alg: "RS256"` ist keine Zierde: oCIS fuehrt keine eigene Positivliste
 * erlaubter Signaturverfahren, dieses Feld ist die gesamte Verengung auf ein
 * Verfahren (Sicherheitsauflage 8 der Design-Spec).
 */
export function publicJwkFromPem(
  publicKeyPem: string,
  kid: string,
): Record<string, unknown> {
  const jwk = createPublicKey(publicKeyPem).export({ format: "jwk" });
  return { ...jwk, use: "sig", alg: "RS256", kid };
}
