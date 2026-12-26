/**
 * Tokens fuer die Dateiablage. Simplave ist selbst der OIDC-Anbieter, deshalb
 * braucht der Zugriff keinen Weiterleitungstanz im Browser: die Server-Seite
 * stellt fuer die bereits angemeldete Person ein kurzlebiges Token aus, und
 * oCIS prueft es gegen unsere JWKS.
 *
 * Der roles-Claim ist Pflicht und muss genau einen der Werte tragen, die oCIS
 * ohne eigene Zuordnungsdatei kennt (ocisUser -> user, ocisAdmin -> admin).
 * Passt kein Eintrag, verweigert oCIS die Anmeldung vollstaendig -- der Wert
 * wird deshalb hier gesetzt und nie aus einer Eingabe abgeleitet.
 */
import { createPrivateKey, createPublicKey, sign, verify } from "node:crypto";

export const FILES_SERVICE_SUBJECT = "easyerp-files-service";
export const FILES_TOKEN_TTL_SECONDS = 300;

export type FilesTokenSubject =
  | { kind: "user"; profileId: string; email: string; displayName: string }
  | { kind: "service" };

export type FilesSigningContext = {
  issuerUrl: string;
  audience: string;
  privateKeyPem: string;
  kid: string;
};

const b64url = (value: Buffer | string): string => Buffer.from(value).toString("base64url");

export function issueFilesAccessToken(
  subject: FilesTokenSubject,
  ctx: FilesSigningContext,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): string {
  const identity =
    subject.kind === "service"
      ? {
          sub: FILES_SERVICE_SUBJECT,
          preferred_username: FILES_SERVICE_SUBJECT,
          email: `${FILES_SERVICE_SUBJECT}@invalid.local`,
          name: "Simplave Dateidienst",
          roles: ["ocisAdmin"],
        }
      : {
          sub: subject.profileId,
          preferred_username: subject.profileId,
          email: subject.email,
          name: subject.displayName,
          roles: ["ocisUser"],
        };

  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT", kid: ctx.kid }));
  const payload = b64url(
    JSON.stringify({
      ...identity,
      iss: ctx.issuerUrl,
      aud: ctx.audience,
      iat: nowSeconds,
      exp: nowSeconds + FILES_TOKEN_TTL_SECONDS,
    }),
  );
  const signingInput = `${header}.${payload}`;
  const signature = sign("sha256", Buffer.from(signingInput), createPrivateKey(ctx.privateKeyPem));
  return `${signingInput}.${b64url(signature)}`;
}

export function verifyFilesAccessToken(
  token: string,
  publicKeyPem: string,
  ctx: { issuerUrl: string },
  nowSeconds: number = Math.floor(Date.now() / 1000),
): { sub: string; email?: string; name?: string } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;

  // Verfahren und Schluesseltyp stehen hier fest und werden absichtlich NICHT aus
  // dem Token-Kopf gelesen. Wer das "vervollstaendigt", indem er alg uebernimmt,
  // haengt die Wahl des Pruefverfahrens an eine Angabe des Angreifers -- damit
  // waere die Signatur als Ganzes umgehbar (alg: "none", HS256 mit dem
  // oeffentlichen Schluessel als Geheimnis).
  // Ein unbrauchbares PEM aus der Konfiguration wuerde hier werfen und die
  // Krypto-Meldung in eine 500-Antwort tragen. Die Funktion liegt im heissen
  // Pfad jeder Dateioperation, also beantwortet sie auch das mit null.
  let signatureOk: boolean;
  try {
    signatureOk = verify(
      "sha256",
      Buffer.from(`${header}.${payload}`),
      createPublicKey(publicKeyPem),
      Buffer.from(signature, "base64url"),
    );
  } catch {
    return null;
  }
  if (!signatureOk) return null;

  let claims: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    if (typeof parsed !== "object" || parsed === null) return null;
    claims = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  if (typeof claims.sub !== "string" || claims.sub.length === 0) return null;
  // Byte-exakter Vergleich ohne Normalisierung: oCIS vergleicht den Issuer
  // ebenso, ein abweichender Schraegstrich am Ende zaehlt dort als fremd.
  // aud wird bewusst nicht geprueft -- oCIS tut es auch nicht, es traegt hier
  // also keine Sicherheitsaussage und darf keine vortaeuschen.
  if (claims.iss !== ctx.issuerUrl) return null;
  if (typeof claims.exp !== "number" || claims.exp <= nowSeconds) return null;

  return {
    sub: claims.sub,
    email: typeof claims.email === "string" ? claims.email : undefined,
    name: typeof claims.name === "string" ? claims.name : undefined,
  };
}
