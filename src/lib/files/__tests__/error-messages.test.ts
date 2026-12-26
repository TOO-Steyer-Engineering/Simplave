import { describe, expect, it } from "vitest";

import {
  FILES_KNOWN_ERROR_CODES,
  filesErrorCodeForStatus,
  filesErrorMessage,
  type FilesRequestContext,
} from "../error-messages";
import { FILES_STATUS_BY_CODE } from "../route-support.server";

/**
 * Gibt den Schluessel unveraendert zurueck: geprueft wird, welchen Schluessel
 * die Abbildung waehlt, nicht wie er in einer Sprache lautet.
 */
const t = (key: string) => key;

const CONTEXTS: FilesRequestContext[] = ["graph", "webdav", "upload"];

/** Die Codes, die die Clients unter `src/lib/files` tatsaechlich werfen. */
const THROWN_CODES = [
  "ocis_unauthorized",
  "ocis_unavailable",
  "forbidden",
  "not_found",
  "conflict",
  "locked",
  "quota_exceeded",
  "invalid_path",
  "invalid_name",
  "upload_failed",
  "invalid_size",
  "chunk_too_large",
];

describe("filesErrorMessage", () => {
  it("bildet einen bekannten Code auf seinen Schlüssel ab", () => {
    expect(filesErrorMessage(t, "quota_exceeded")).toBe("files.errors.quota_exceeded");
  });

  it("fängt einen unbekannten Code ab, statt ihn anzuzeigen", () => {
    expect(filesErrorMessage(t, "irgendwas_neues")).toBe("files.errors.unknown");
  });

  it("kennt jeden Code, den der Graph-, WebDAV- und TUS-Client wirft", () => {
    for (const code of [
      ...THROWN_CODES,
      "auth",
      "tenant",
      "share_cross_tenant",
      "company_space_undeletable",
      "module_disabled",
    ]) {
      expect(FILES_KNOWN_ERROR_CODES.has(code)).toBe(true);
      expect(filesErrorMessage(t, code)).toBe(`files.errors.${code}`);
    }
  });

  /**
   * Sicherheitsauflage 6: was der Browser sieht, verraet kein Innenleben. Ein
   * Code, der aus einer fremden Quelle stammt, darf nicht Teil des Schluessels
   * werden -- sonst stuende die oCIS-Adresse, ein Token oder eine
   * Bibliotheksmeldung woertlich auf dem Bildschirm.
   */
  it("lässt keine fremde Meldung in den Schlüssel durchschlagen", () => {
    for (const raw of [
      "https://ocis.easyerp.internal:9200/dav/spaces/1$2!3/Projekte",
      "Bearer eyJhbGciOiJSUzI1NiJ9.abc.def",
      'failed to verify access token: token is unverifiable: JWK "alg"',
      "<script>alert(1)</script>",
      "quota_exceeded ",
      "QUOTA_EXCEEDED",
      "",
    ]) {
      expect(filesErrorMessage(t, raw)).toBe("files.errors.unknown");
    }
  });

  /**
   * Ein Schluessel mit Punkt darin waere im verschachtelten Katalog ein Pfad
   * und traefe damit einen fremden Zweig statt `files.errors.unknown`.
   */
  it("führt keinen Code, der als Katalogpfad gelesen würde", () => {
    for (const code of FILES_KNOWN_ERROR_CODES) {
      expect(code).toMatch(/^[a-z][a-z0-9_]*$/u);
    }
  });
});

/**
 * Die Klammer zwischen dem Codevorrat und der Statuszuordnung.
 *
 * Die beiden Listen bleiben absichtlich getrennt -- Status→Code deutet, was
 * oCIS geantwortet hat, Code→Status sagt, was *wir* dem Browser antworten, und
 * neun der Codes entstehen nie aus einem Status. Getrennt heisst aber nicht
 * unverbunden: ohne diese Pruefung faellt ein spaeter ergaenzter Code ohne
 * Statuszeile still in das `?? 500` der Antwortbildung.
 */
describe("Codevorrat und Statuszuordnung", () => {
  it("gibt jedem bekannten Code einen Status, und keinen davon als Serverfehler", () => {
    for (const code of FILES_KNOWN_ERROR_CODES) {
      const status = FILES_STATUS_BY_CODE.get(code);
      expect(status, `kein Status fuer "${code}"`).toBeTypeOf("number");
      // 500 hiesse "wir haben versagt" -- fuer eine Aussage ueber die Anfrage
      // waere das die falsche Auskunft, und `?? 500` ist genau der stille Weg
      // dorthin.
      expect(status, `"${code}" antwortet als Serverfehler`).not.toBe(500);
    }
  });

  it("fuehrt keinen Status zu einem Code, den die Oberflaeche nicht uebersetzt", () => {
    // Die andere Richtung: ein Status ohne Code im Vorrat waere eine Antwort,
    // die `filesErrorMessage` als "unknown" abfinge.
    for (const code of FILES_STATUS_BY_CODE.keys()) {
      expect(FILES_KNOWN_ERROR_CODES.has(code), `"${code}" fehlt im Codevorrat`).toBe(true);
    }
  });
});

describe("filesErrorCodeForStatus", () => {
  it.each([
    [401, "ocis_unauthorized"],
    [403, "forbidden"],
    [404, "not_found"],
    [423, "locked"],
    [507, "quota_exceeded"],
  ])("bildet Status %i in jedem Zusammenhang auf %s ab", (status, code) => {
    for (const context of CONTEXTS) {
      expect(filesErrorCodeForStatus(status, context)).toBe(code);
    }
  });

  /**
   * Der Grund, warum die Abbildung den Zusammenhang braucht und nicht bloss
   * eine Tabelle ist. 405 meldet WebDAV fuer `MKCOL` auf einen vorhandenen
   * Ordner, 412 fuer ein belegtes Ziel bei `MOVE` -- beim Upload ist 412
   * dagegen eine nicht unterstuetzte Protokollversion und 413 ein Abschnitt
   * ueber der angekuendigten Gesamtlaenge. Wer das einebnet, meldet einem
   * Menschen "gibt es schon", wo das Protokoll verletzt wurde.
   *
   * Bei `graph` ist 412 kein Konflikt: der Graph-Client sendet keine Bedingung,
   * auf die eine solche Antwort passen wuerde.
   */
  it.each([
    [405, "ocis_unavailable", "conflict", "upload_failed"],
    [409, "conflict", "conflict", "conflict"],
    [412, "ocis_unavailable", "conflict", "upload_failed"],
    [413, "ocis_unavailable", "ocis_unavailable", "upload_failed"],
    [400, "ocis_unavailable", "ocis_unavailable", "upload_failed"],
  ])(
    "unterscheidet Status %i je Zusammenhang (%s / %s / %s)",
    (status, graph, webdav, upload) => {
      expect(filesErrorCodeForStatus(status, "graph")).toBe(graph);
      expect(filesErrorCodeForStatus(status, "webdav")).toBe(webdav);
      expect(filesErrorCodeForStatus(status, "upload")).toBe(upload);
    },
  );

  it.each([500, 502, 503, 504])(
    "meldet Status %i überall als nicht erreichbaren Dienst",
    (status) => {
      for (const context of CONTEXTS) {
        expect(filesErrorCodeForStatus(status, context)).toBe("ocis_unavailable");
      }
    },
  );

  /** 0 heisst in allen drei Clients "es kam nichts zurueck, das ein Status waere". */
  it("behandelt einen fehlenden Status als nicht erreichbaren Dienst", () => {
    for (const context of CONTEXTS) {
      expect(filesErrorCodeForStatus(0, context)).toBe("ocis_unavailable");
    }
  });

  /**
   * Kein Status -- auch kein kuenftiger, hier nicht bedachter -- darf zu einem
   * Code fuehren, den `filesErrorMessage` als unbekannt abfaengt: das waere in
   * der Oberflaeche "Etwas ist schiefgelaufen" statt der Ursache.
   */
  it("liefert für jeden denkbaren Status einen übersetzten Code", () => {
    for (const context of CONTEXTS) {
      for (let status = 0; status <= 600; status += 1) {
        const code = filesErrorCodeForStatus(status, context);
        expect(FILES_KNOWN_ERROR_CODES.has(code)).toBe(true);
        expect(filesErrorMessage(t, code)).toBe(`files.errors.${code}`);
      }
    }
  });
});
