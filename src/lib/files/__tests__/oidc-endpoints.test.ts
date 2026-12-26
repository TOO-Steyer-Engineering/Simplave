import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPrivateKey } from "node:crypto";

import type { StoredFilesConfig } from "@/lib/database/runtime.server";
import { generateFilesSigningKey } from "../signing-key";
import { issueFilesAccessToken } from "../oidc-tokens";

const runtime = vi.hoisted(() => ({
  files: null as StoredFilesConfig | null,
  /** Zaehlt die Plattenzugriffe, die der Zwischenspeicher einsparen soll. */
  reads: 0,
}));

/**
 * Die mtime der Konfigurationsdatei, abgeleitet aus ihrem Inhalt.
 *
 * Am laufenden System aendert sich mit dem `files`-Block auch die Datei. Eine
 * Attrappe mit fester mtime wuerde stattdessen belegen, dass der
 * Zwischenspeicher eine Aenderung verschluckt -- und alle Tests unten, die die
 * Konfiguration zwischen zwei Abrufen umstellen, pruefen dann nur ihn.
 */
const mtimeOf = vi.hoisted(() => (value: unknown): number => {
  const text = JSON.stringify(value ?? null);
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) | 0;
  }
  return hash;
});
/**
 * Die Datenbank-Clients der Anwendung als Attrappe: die Anbieter-Endpunkte
 * liegen im heissen Pfad jeder Dateioperation (gemessen: 12 userinfo-Abrufe auf
 * 13 Anfragen). Wer hier eine Abfrage einbaut, laesst diese Zaehler anschlagen.
 */
const databaseClients = vi.hoisted(() => ({
  createClient: vi.fn(),
  createServiceRoleClient: vi.fn(),
}));

vi.mock("@/lib/database/runtime.server", () => ({
  getRuntimeConfigPath: () => "/nicht/vorhanden/runtime-config.json",
  getRuntimeFilesConfig: async () => {
    runtime.reads += 1;
    return runtime.files;
  },
}));
vi.mock("@/lib/database/server", () => databaseClients);
vi.mock("node:fs/promises", () => ({ stat: async () => ({ mtimeMs: mtimeOf(runtime.files) }) }));

import { GET as discoveryGet } from "@/app/.well-known/openid-configuration/route";
import { GET as jwksGet } from "@/app/api/files/oidc/jwks.json/route";
import { GET as userinfoGet } from "@/app/api/files/oidc/userinfo/route";
import { config as proxyConfig } from "@/proxy";

const OEFFENTLICHE_PFADE = [
  "/.well-known/openid-configuration",
  "/api/files/oidc/jwks.json",
  "/api/files/oidc/userinfo",
] as const;

const ISSUER = "https://erp.example";
const key = generateFilesSigningKey();
const configured: StoredFilesConfig = {
  enabled: true,
  issuerUrl: ISSUER,
  audience: "web",
  externalUrl: "https://files.example",
  signingKeyPrivatePem: key.privateKeyPem,
  signingKeyPublicPem: key.publicKeyPem,
  signingKeyId: key.kid,
};

const person = {
  kind: "user" as const,
  profileId: "11111111-2222-3333-4444-555555555555",
  email: "mila@example.org",
  displayName: "Mila Bauer",
};
const signingCtx = {
  issuerUrl: ISSUER,
  audience: "web",
  privateKeyPem: key.privateKeyPem,
  kid: key.kid,
};

/** Die sechs geheimen Bestandteile eines privaten RSA-JWK. */
const RSA_PRIVATE_MEMBERS = ["d", "p", "q", "dp", "dq", "qi"] as const;

function userinfoRequest(authorization?: string): Request {
  return new Request(`${ISSUER}/api/files/oidc/userinfo`, {
    headers: authorization === undefined ? undefined : { authorization },
  });
}

/** Kein Claim der Person darf in einer abgewiesenen Antwort auftauchen. */
async function expectNoClaimsLeaked(response: Response, label: string) {
  const body = await response.text();
  for (const claim of [person.profileId, person.email, person.displayName]) {
    expect(body, `${label} verrät ${claim}`).not.toContain(claim);
  }
}

beforeEach(() => {
  runtime.files = configured;
  runtime.reads = 0;
  databaseClients.createClient.mockClear();
  databaseClients.createServiceRoleClient.mockClear();
});

describe("Erreichbarkeit ohne ERP-Sitzung", () => {
  it("hält die drei Anbieter-Endpunkte aus der Positivliste von src/proxy.ts heraus", () => {
    // oCIS ruft alle drei serverseitig ab, ohne Sitzung und ohne Cookie. Die
    // Absicherung laeuft ueber eine Positivliste literaler Praefixe -- ein
    // Matcher mit Regex-Anteil koennte die Endpunkte unbemerkt hinter die
    // Anmeldung ziehen; das Symptom waere ein 401 aus oCIS ohne Hinweis darauf,
    // dass EasyERP eine Weiterleitung zur Anmeldeseite geschickt hat.
    expect(proxyConfig.matcher.length).toBeGreaterThan(0);
    for (const eintrag of proxyConfig.matcher) {
      if (typeof eintrag !== "string") {
        // Einzige Ausnahme: der Server-Action-Wächter (Befund B-12). Er greift nur
        // mit dem Kopf `next-action`, den oCIS nie schickt.
        expect(eintrag.has, JSON.stringify(eintrag)).toEqual([
          { type: "header", key: "next-action" },
        ]);
        continue;
      }
      expect(eintrag, eintrag).toMatch(/^\/[a-z-]+(\/:path\*)?$/u);
      const praefix = eintrag.replace("/:path*", "");
      for (const pfad of OEFFENTLICHE_PFADE) {
        expect(pfad === praefix || pfad.startsWith(`${praefix}/`), `${eintrag} fängt ${pfad}`).toBe(
          false,
        );
      }
    }
  });
});

describe("GET /.well-known/openid-configuration", () => {
  it("liefert das Discovery-Dokument als JSON", async () => {
    const res = await discoveryGet();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    const doc = await res.json();
    expect(doc.jwks_uri).toBe(`${ISSUER}/api/files/oidc/jwks.json`);
    expect(doc.userinfo_endpoint).toBe(`${ISSUER}/api/files/oidc/userinfo`);
    expect(doc.id_token_signing_alg_values_supported).toEqual(["RS256"]);
  });

  it("nennt den Aussteller byte-identisch zur Konfiguration", async () => {
    // oCIS vergleicht den Wert byte-exakt gegen OCIS_OIDC_ISSUER: weder ein
    // zusaetzlicher Schraegstrich noch eine andere Gross-/Kleinschreibung
    // ueberlebt den Vergleich. "Enthaelt den Wert" genuegt hier nicht.
    for (const issuerUrl of [ISSUER, "http://EasyERP.localhost:8035", "https://erp.example/erp"]) {
      runtime.files = { ...configured, issuerUrl };
      const doc = await (await discoveryGet()).json();
      expect(doc.issuer, issuerUrl).toBe(issuerUrl);
    }
  });

  it("antwortet mit 404, solange das Modul nicht eingerichtet ist", async () => {
    for (const files of [null, {}, { ...configured, issuerUrl: null }] as (StoredFilesConfig | null)[]) {
      runtime.files = files;
      const res = await discoveryGet();
      expect(res.status).toBe(404);
      expect(await res.text()).toBe("Not found");
    }
  });
});

describe("GET /api/files/oidc/jwks.json", () => {
  it("liefert genau den öffentlichen Schlüssel des Paares", async () => {
    const res = await jwksGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.keys).toHaveLength(1);
    expect(body.keys[0]).toMatchObject({ kty: "RSA", use: "sig", kid: key.kid, e: "AQAB" });
    expect(body.keys[0].n).toBe(createPrivateKey(key.privateKeyPem).export({ format: "jwk" }).n);
  });

  it("nagelt das Signaturverfahren mit alg auf RS256 fest", async () => {
    // Sicherheitsauflage 8: oCIS fuehrt keine eigene Positivliste erlaubter
    // Verfahren. Faellt dieses Feld weg, nimmt es auch RS384, RS512 und PS256
    // an -- am laufenden Dienst gemessen.
    const jwk = (await (await jwksGet()).json()).keys[0];
    expect(Object.keys(jwk)).toContain("alg");
    expect(jwk.alg).toBe("RS256");
  });

  it("gibt in der ausgelieferten Antwort keinen privaten Bestandteil preis", async () => {
    // Sicherheitsauflage 7. Geprueft wird der serialisierte Koerper, nicht das
    // Objekt: der files-Block haelt privaten und oeffentlichen Teil beieinander
    // und schuetzt von sich aus nichts.
    const privateJwk = createPrivateKey(key.privateKeyPem).export({ format: "jwk" }) as Record<
      string,
      string
    >;
    // Ohne diese Zusicherung wuerde die Schleife unten bei leerer Liste
    // stillschweigend bestehen.
    expect(RSA_PRIVATE_MEMBERS.filter((name) => typeof privateJwk[name] === "string")).toEqual(
      [...RSA_PRIVATE_MEMBERS],
    );

    const body = await (await jwksGet()).text();
    for (const name of RSA_PRIVATE_MEMBERS) {
      expect(body, `privater Bestandteil ${name}`).not.toContain(privateJwk[name]);
      expect(JSON.parse(body).keys[0], `privater Bestandteil ${name}`).not.toHaveProperty(name);
    }
    expect(body).not.toContain("PRIVATE KEY");
    expect(body).not.toContain(key.privateKeyPem);
  });

  it("antwortet mit 404, solange kein Schlüssel eingerichtet ist", async () => {
    for (const files of [
      null,
      {},
      { ...configured, signingKeyPublicPem: null },
      { ...configured, signingKeyId: null },
    ] as (StoredFilesConfig | null)[]) {
      runtime.files = files;
      const res = await jwksGet();
      expect(res.status).toBe(404);
      expect(await res.text()).toBe("Not found");
    }
  });
});

describe("GET /api/files/oidc/userinfo", () => {
  it("bildet die Claims aus dem vorgelegten Token", async () => {
    const token = issueFilesAccessToken(person, signingCtx);
    const res = await userinfoGet(userinfoRequest(`Bearer ${token}`));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      sub: person.profileId,
      preferred_username: person.profileId,
      email: person.email,
      name: person.displayName,
    });
  });

  it("liefert roles nicht mit -- der Claim steht nur im Token", async () => {
    // oCIS fuehrt Token- und userinfo-Claims zusammen; die Rollenzuordnung
    // greift am Token. Eine zweite Quelle fuer roles waere eine zweite
    // Wahrheit ueber die Rechte einer Person.
    const token = issueFilesAccessToken(person, signingCtx);
    expect(await (await userinfoGet(userinfoRequest(`Bearer ${token}`))).json()).not.toHaveProperty(
      "roles",
    );
  });

  it("nimmt das Schema unabhängig von der Schreibweise an", async () => {
    const token = issueFilesAccessToken(person, signingCtx);
    for (const scheme of ["Bearer", "bearer", "BEARER"]) {
      const res = await userinfoGet(userinfoRequest(`${scheme} ${token}`));
      expect(res.status, scheme).toBe(200);
    }
  });

  it("überlässt die Antwort keinem gemeinsamen Zwischenspeicher", async () => {
    // Die Adresse ist fuer jede Person dieselbe, der Inhalt nicht. Ohne
    // no-store darf ein Reverse-Proxy zwischen oCIS und EasyERP die Claims
    // einer Person an die naechste ausliefern.
    const token = issueFilesAccessToken(person, signingCtx);
    const res = await userinfoGet(userinfoRequest(`Bearer ${token}`));
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("weist jedes nicht selbst ausgestellte Token ab", async () => {
    const fremd = generateFilesSigningKey();
    const gueltig = issueFilesAccessToken(person, signingCtx);
    const [head, payload, sig] = gueltig.split(".");

    const abzuweisen: [string, string | undefined][] = [
      ["ohne Authorization-Kopf", undefined],
      ["leerer Kopf", ""],
      ["ohne Schema", gueltig],
      ["fremdes Schema", `Basic ${gueltig}`],
      ["Bearer ohne Token", "Bearer "],
      ["unbrauchbares Token", "Bearer nicht.mal.ein-jwt"],
      [
        "abgelaufenes Token",
        `Bearer ${issueFilesAccessToken(person, signingCtx, 1_000_000)}`,
      ],
      [
        "fremd signiertes Token",
        `Bearer ${issueFilesAccessToken(person, {
          ...signingCtx,
          privateKeyPem: fremd.privateKeyPem,
          kid: fremd.kid,
        })}`,
      ],
      [
        "fremder Aussteller",
        `Bearer ${issueFilesAccessToken(person, {
          ...signingCtx,
          issuerUrl: "https://boese.example",
        })}`,
      ],
      [
        "veränderter Inhalt",
        `Bearer ${head}.${Buffer.from(
          JSON.stringify({
            ...JSON.parse(Buffer.from(payload, "base64url").toString()),
            sub: "fremd",
          }),
        ).toString("base64url")}.${sig}`,
      ],
    ];

    for (const [label, authorization] of abzuweisen) {
      const res = await userinfoGet(userinfoRequest(authorization));
      expect(res.status, label).toBe(401);
      await expectNoClaimsLeaked(res, label);
    }
  });

  it("gibt bei nicht eingerichtetem Modul auch mit gültigem Token keine Claims heraus", async () => {
    const token = issueFilesAccessToken(person, signingCtx);
    for (const files of [
      null,
      {},
      { ...configured, signingKeyPublicPem: null },
      { ...configured, issuerUrl: null },
    ] as (StoredFilesConfig | null)[]) {
      runtime.files = files;
      const res = await userinfoGet(userinfoRequest(`Bearer ${token}`));
      expect(res.status).toBe(404);
      await expectNoClaimsLeaked(res, "nicht eingerichtet");
    }
  });

  it("liest die Konfiguration nicht bei jedem Abruf von der Platte", async () => {
    // Gemessen: rund zwoelf userinfo-Abrufe je Dateioperation. Ohne
    // Zwischenspeicher ist jeder davon ein Lesevorgang auf
    // data/runtime-config.json -- genau die Messung, wegen der es ihn gibt.
    // Der abweichende Wert erzwingt den einen erwarteten Lesevorgang, statt sich
    // auf den Zustand aus einem vorigen Test zu verlassen.
    runtime.files = { ...configured, audience: "zwischenspeicher-probe" };
    runtime.reads = 0;
    const token = issueFilesAccessToken(person, signingCtx);
    for (let i = 0; i < 12; i += 1) {
      expect((await userinfoGet(userinfoRequest(`Bearer ${token}`))).status).toBe(200);
    }
    expect(runtime.reads).toBe(1);
  });

  it("befragt die ERP-Datenbank bei keinem Aufruf, auch nicht bei Wiederholung", async () => {
    // Gemessener heisser Pfad: mehrfache Abrufe fuer dieselbe Person je
    // Dateioperation. Die Antwort entsteht allein aus dem Token.
    const token = issueFilesAccessToken(person, signingCtx);
    for (let i = 0; i < 3; i += 1) {
      expect((await userinfoGet(userinfoRequest(`Bearer ${token}`))).status).toBe(200);
    }
    expect(databaseClients.createClient).not.toHaveBeenCalled();
    expect(databaseClients.createServiceRoleClient).not.toHaveBeenCalled();
  });
});

describe("Alle drei Endpunkte am Zwischenspeicher", () => {
  const abrufe: Array<[string, () => Promise<Response>]> = [
    ["Discovery", () => discoveryGet()],
    ["JWKS", () => jwksGet()],
    [
      "userinfo",
      () => userinfoGet(userinfoRequest(`Bearer ${issueFilesAccessToken(person, signingCtx)}`)),
    ],
  ];

  it.each(abrufe)("liest bei %s nur einmal von der Platte", async (_name, abruf) => {
    runtime.files = { ...configured, audience: `probe-${_name}` };
    runtime.reads = 0;
    for (let i = 0; i < 4; i += 1) expect((await abruf()).status).toBe(200);
    expect(runtime.reads).toBe(1);
  });

  it.each(abrufe)("nimmt bei %s eine geaenderte Datei ohne Neustart an", async (_name, abruf) => {
    // Der Zwischenspeicher darf die Einrichtung nicht ueberdauern: wer das Modul
    // gerade eingerichtet oder abgeschaltet hat, erwartet keine zweite Wahrheit
    // fuer die naechsten Sekunden.
    expect((await abruf()).status).toBe(200);
    runtime.files = null;
    expect((await abruf()).status).toBe(404);
  });
});
