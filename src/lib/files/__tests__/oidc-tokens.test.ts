import { describe, expect, it } from "vitest";
import { createHmac, createPrivateKey, sign } from "node:crypto";

import { generateFilesSigningKey } from "../signing-key";
import {
  FILES_SERVICE_SUBJECT,
  FILES_TOKEN_TTL_SECONDS,
  issueFilesAccessToken,
  verifyFilesAccessToken,
  type FilesTokenSubject,
} from "../oidc-tokens";

const key = generateFilesSigningKey();
const ctx = {
  issuerUrl: "https://erp.example",
  audience: "web",
  privateKeyPem: key.privateKeyPem,
  kid: key.kid,
};
const person = {
  kind: "user" as const,
  profileId: "11111111-2222-3333-4444-555555555555",
  email: "mila@example.org",
  displayName: "Mila Bauer",
};

function claimsOf(token: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
}

function headerOf(token: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString());
}

/** Ein gueltig signiertes Token mit frei waehlbarem Inhalt. */
function signRaw(payloadRaw: string): string {
  const head = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT", kid: key.kid })).toString(
    "base64url",
  );
  const body = Buffer.from(payloadRaw).toString("base64url");
  const signature = sign(
    "sha256",
    Buffer.from(`${head}.${body}`),
    createPrivateKey(key.privateKeyPem),
  );
  return `${head}.${body}.${signature.toString("base64url")}`;
}

describe("issueFilesAccessToken", () => {
  it("setzt sub auf die Profil-Kennung", () => {
    expect(claimsOf(issueFilesAccessToken(person, ctx)).sub).toBe(person.profileId);
  });

  it("liefert genau eine abgebildete Rolle für Personen", () => {
    expect(claimsOf(issueFilesAccessToken(person, ctx)).roles).toEqual(["ocisUser"]);
  });

  it("gibt der Verwaltungsidentität die Admin-Rolle und ein festes Subjekt", () => {
    const claims = claimsOf(issueFilesAccessToken({ kind: "service" }, ctx));
    expect(claims.sub).toBe(FILES_SERVICE_SUBJECT);
    expect(claims.roles).toEqual(["ocisAdmin"]);
  });

  it("übernimmt iss und aud unverändert aus der Konfiguration", () => {
    const claims = claimsOf(issueFilesAccessToken(person, ctx));
    expect(claims.iss).toBe("https://erp.example");
    expect(claims.aud).toBe("web");
  });

  it("läuft kurzfristig ab", () => {
    const claims = claimsOf(issueFilesAccessToken(person, ctx, 1_000_000));
    expect(claims.iat).toBe(1_000_000);
    expect(claims.exp).toBe(1_000_000 + FILES_TOKEN_TTL_SECONDS);
    expect(FILES_TOKEN_TTL_SECONDS).toBeLessThanOrEqual(900);
  });

  it("nennt die kid im Kopf, damit oCIS den Schlüssel findet", () => {
    expect(headerOf(issueFilesAccessToken(person, ctx))).toMatchObject({
      alg: "RS256",
      typ: "JWT",
      kid: key.kid,
    });
  });

  it("übernimmt die kid aus der Konfiguration, statt eine neue zu bilden", () => {
    // Eine wechselnde kid wuerde jedes bereits ausgestellte Token entwerten.
    const kids = [
      headerOf(issueFilesAccessToken(person, ctx)).kid,
      headerOf(issueFilesAccessToken(person, ctx)).kid,
      headerOf(issueFilesAccessToken({ kind: "service" }, ctx)).kid,
    ];
    expect(kids).toEqual([key.kid, key.kid, key.kid]);
  });

  it("trägt Mail und Namen für die automatische Anlage", () => {
    const claims = claimsOf(issueFilesAccessToken(person, ctx));
    expect(claims.email).toBe("mila@example.org");
    expect(claims.name).toBe("Mila Bauer");
    expect(claims.preferred_username).toBe(person.profileId);
  });

  it("trägt für jedes Subjekt genau einen abgebildeten Rollenwert", () => {
    // Passt kein Eintrag der Zuordnung, verweigert oCIS die Anmeldung
    // vollstaendig -- leer oder mehrwertig ist deshalb kein zulaessiger Zustand.
    for (const subject of [person, { kind: "service" as const }]) {
      const roles = claimsOf(issueFilesAccessToken(subject, ctx)).roles;
      expect(Array.isArray(roles)).toBe(true);
      expect(roles).toHaveLength(1);
      expect(["ocisUser", "ocisAdmin"]).toContain((roles as string[])[0]);
    }
  });

  it("leitet die Rolle nie aus der Eingabe ab", () => {
    const geschmuggelt = {
      ...person,
      roles: ["ocisAdmin"],
      sub: FILES_SERVICE_SUBJECT,
    } as unknown as FilesTokenSubject;
    const claims = claimsOf(issueFilesAccessToken(geschmuggelt, ctx));
    expect(claims.roles).toEqual(["ocisUser"]);
    expect(claims.sub).toBe(person.profileId);
  });
});

describe("verifyFilesAccessToken", () => {
  it("nimmt ein selbst ausgestelltes Token an", () => {
    const token = issueFilesAccessToken(person, ctx);
    expect(verifyFilesAccessToken(token, key.publicKeyPem, ctx)?.sub).toBe(person.profileId);
  });

  it("gibt Mail und Namen zurück, an denen die Anlage in oCIS hängt", () => {
    const token = issueFilesAccessToken(person, ctx);
    expect(verifyFilesAccessToken(token, key.publicKeyPem, ctx)).toEqual({
      sub: person.profileId,
      email: person.email,
      name: person.displayName,
    });
  });

  it("weist ab statt zu werfen, wenn der konfigurierte Schlüssel unbrauchbar ist", () => {
    const token = issueFilesAccessToken(person, ctx);
    expect(verifyFilesAccessToken(token, "kein pem", ctx)).toBeNull();
    expect(verifyFilesAccessToken(token, "", ctx)).toBeNull();
  });

  it("weist ein gültig signiertes Token ab, dessen Inhalt kein Objekt ist", () => {
    expect(verifyFilesAccessToken(signRaw("null"), key.publicKeyPem, ctx)).toBeNull();
    expect(verifyFilesAccessToken(signRaw('"text"'), key.publicKeyPem, ctx)).toBeNull();
  });

  it("weist ein Token mit verändertem Inhalt ab", () => {
    const token = issueFilesAccessToken(person, ctx);
    const [head, , sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ ...claimsOf(token), sub: "fremd" })).toString(
      "base64url",
    );
    expect(verifyFilesAccessToken(`${head}.${forged}.${sig}`, key.publicKeyPem, ctx)).toBeNull();
  });

  it("weist ein Token eines fremden Schlüssels ab", () => {
    const other = generateFilesSigningKey();
    const token = issueFilesAccessToken(person, {
      ...ctx,
      privateKeyPem: other.privateKeyPem,
      kid: other.kid,
    });
    expect(verifyFilesAccessToken(token, key.publicKeyPem, ctx)).toBeNull();
  });

  it("weist ein Token mit untergeschobener kid ab", () => {
    const token = issueFilesAccessToken(person, ctx);
    const [, payload, sig] = token.split(".");
    const fremderKopf = Buffer.from(
      JSON.stringify({ ...headerOf(token), kid: "unbekannte-kid" }),
    ).toString("base64url");
    expect(
      verifyFilesAccessToken(`${fremderKopf}.${payload}.${sig}`, key.publicKeyPem, ctx),
    ).toBeNull();
  });

  it("weist ein abgelaufenes Token ab", () => {
    const token = issueFilesAccessToken(person, ctx, 1_000_000);
    expect(verifyFilesAccessToken(token, key.publicKeyPem, ctx, 1_000_000 + 10_000)).toBeNull();
  });

  it("weist ein Token mit fremdem iss ab", () => {
    const token = issueFilesAccessToken(person, { ...ctx, issuerUrl: "https://boese.example" });
    expect(verifyFilesAccessToken(token, key.publicKeyPem, ctx)).toBeNull();
  });

  it("vergleicht iss byte-exakt", () => {
    // Am laufenden oCIS gemessen: weder ein zusaetzlicher Schraegstrich noch
    // ein grossgeschriebener Wirtsname werden normalisiert.
    const knappDaneben = ["https://erp.example/", "https://ERP.example", "https://erp.example "];
    for (const issuerUrl of knappDaneben) {
      const token = issueFilesAccessToken(person, { ...ctx, issuerUrl });
      expect(claimsOf(token).iss, issuerUrl).toBe(issuerUrl);
      expect(verifyFilesAccessToken(token, key.publicKeyPem, ctx), issuerUrl).toBeNull();
    }
  });

  it("lässt sich durch einen Verfahrenswechsel im Kopf nicht täuschen", () => {
    // Die Prüfung erwartet immer eine RSA-Signatur; das alg-Feld des Kopfes
    // entscheidet nichts. oCIS führt keine eigene Positivliste der Verfahren.
    const inhalt = Buffer.from(
      JSON.stringify({ sub: person.profileId, iss: ctx.issuerUrl, exp: 9_999_999_999 }),
    ).toString("base64url");

    const ohneKopf = Buffer.from(
      JSON.stringify({ alg: "none", typ: "JWT", kid: key.kid }),
    ).toString("base64url");
    expect(verifyFilesAccessToken(`${ohneKopf}.${inhalt}.`, key.publicKeyPem, ctx)).toBeNull();

    const hmacKopf = Buffer.from(
      JSON.stringify({ alg: "HS256", typ: "JWT", kid: key.kid }),
    ).toString("base64url");
    const hmac = createHmac("sha256", key.publicKeyPem)
      .update(`${hmacKopf}.${inhalt}`)
      .digest("base64url");
    expect(
      verifyFilesAccessToken(`${hmacKopf}.${inhalt}.${hmac}`, key.publicKeyPem, ctx),
    ).toBeNull();
  });

  it("weist ein gültig signiertes Token mit unlesbarem Inhalt ab", () => {
    // Nur ueber die eigene Signatur erreichbar; ohne diesen Fall bliebe der
    // Fehlerzweig der Inhaltsauswertung ungeprueft.
    expect(verifyFilesAccessToken(signRaw("kein json"), key.publicKeyPem, ctx)).toBeNull();
  });

  it("beantwortet unbrauchbare Eingaben mit null, ohne zu werfen", () => {
    const gueltig = issueFilesAccessToken(person, ctx);
    const [head, payload, sig] = gueltig.split(".");
    for (const kaputt of [
      "",
      "..",
      "a.b.c",
      `${head}.${payload}`,
      `${head}.${payload}.${sig}.${sig}`,
      `${head}.${Buffer.from("kein json").toString("base64url")}.${sig}`,
    ]) {
      expect(() => verifyFilesAccessToken(kaputt, key.publicKeyPem, ctx)).not.toThrow();
      expect(verifyFilesAccessToken(kaputt, key.publicKeyPem, ctx)).toBeNull();
    }
  });
});
