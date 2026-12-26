/**
 * Fehlerschluessel-Uebersetzer fuer die Dateiablage, nach dem Vorbild von
 * src/lib/notes/error-messages.ts.
 *
 * oCIS liefert Meldungen in eigener Sprache und mit internen Pfaden. Nichts
 * davon erreicht die Oberflaeche: jeder Status wird hier auf einen der Codes
 * unten abgebildet, und was hier nicht steht, wird zu "unknown" -- ein
 * unbekannter Code woertlich als `files.errors.<text>` anzuzeigen waere
 * zugleich unleserlich und ein Informationsleck (Sicherheitsauflage 6).
 *
 * Das Modul bleibt ein Blatt: es importiert nichts aus `ocis-*`, der Graph-, der
 * WebDAV- und der TUS-Client importieren daraus. Andersherum entstuende ein
 * Zirkel.
 */
export const FILES_KNOWN_ERROR_CODES = new Set([
  // Kontext und Berechtigung
  "auth",
  "tenant",
  "forbidden",
  "module_disabled",
  // Von oCIS abgebildet
  "ocis_unauthorized",
  "ocis_unavailable",
  "not_found",
  "conflict",
  "locked",
  "quota_exceeded",
  // Eigene Pruefungen
  "invalid_path",
  "invalid_name",
  // Zwei Fehler des Aufrufers beim Upload, die `upload_failed` nicht sein
  // duerfen: der meldet "der nachgelagerte Dienst hat versagt" (502) und
  // schickte damit jeden, der den Fehler sucht, zu oCIS statt zur Anfrage.
  // Getrennt, weil die Abhilfe verschieden ist: eine fehlende Groesse muss der
  // Aufrufer nachtragen, bei einem zu langen Abschnitt richtet er sich am
  // gemeldeten Versatz neu aus.
  "invalid_size",
  "chunk_too_large",
  "upload_failed",
  "share_cross_tenant",
  "company_space_undeletable",
]);

export function filesErrorMessage(t: (key: string) => string, code: string): string {
  return t(`files.errors.${FILES_KNOWN_ERROR_CODES.has(code) ? code : "unknown"}`);
}

/**
 * Der Zusammenhang, in dem ein Status entstanden ist.
 *
 * `upload` und nicht `tus`: benannt ist die Aktion, die scheitert, nicht das
 * Protokoll, mit dem sie ablaeuft.
 */
export type FilesRequestContext = "graph" | "webdav" | "upload";

/**
 * Der Teil der Abbildung, der ueberall gleich ist.
 *
 * 401 wird bewusst nicht zu `forbidden`: ein abgelehntes Token ist ein Fehler
 * unserer Anmeldung an oCIS, ein 403 die Antwort auf eine Person, die auf
 * diesen Space kein Recht hat.
 */
const SHARED_CODE_BY_STATUS = new Map<number, string>([
  [401, "ocis_unauthorized"],
  [403, "forbidden"],
  [404, "not_found"],
  [423, "locked"],
  [507, "quota_exceeded"],
]);

type ContextRules = {
  /** Status, die nur in diesem Zusammenhang eine eigene Bedeutung tragen. */
  readonly codeByStatus: ReadonlyMap<number, string>;
  /** Aussage fuer jeden uebrigen 4xx -- oder `null`, wenn es keine gibt. */
  readonly clientErrorCode: string | null;
};

const CONTEXTS: Record<FilesRequestContext, ContextRules> = {
  graph: {
    // 409 meldet LibreGraph fuer eine belegte Kennung -- etwa einen Nutzernamen,
    // den es schon gibt. 412 steht hier nicht: der Graph-Client sendet kein
    // `If-Match` und keine andere Bedingung, es gibt also keinen Aufruf, der
    // damit antworten koennte.
    codeByStatus: new Map([[409, "conflict"]]),
    clientErrorCode: null,
  },
  webdav: {
    // 405 meldet WebDAV fuer `MKCOL` auf einen vorhandenen Ordner, 412 fuer ein
    // belegtes Ziel bei `MOVE` mit `Overwrite: F`, 409 fuer einen fehlenden
    // Elternordner. Fuer die Oberflaeche ist das dreimal derselbe Konflikt.
    codeByStatus: new Map([
      [405, "conflict"],
      [409, "conflict"],
      [412, "conflict"],
    ]),
    clientErrorCode: null,
  },
  upload: {
    // Nach TUS 1.0.0 meldet 409 den Versatzkonflikt: der gesendete
    // `Upload-Offset` passt nicht zu dem, den der Server haelt. 412 ist hier
    // dagegen eine nicht unterstuetzte Protokollversion und damit kein
    // Zielkonflikt -- es faellt in `clientErrorCode`, der jeden uebrigen 4xx
    // eines TUS-Ablaufs als Protokollverstoss meldet und nicht als Ausfall.
    codeByStatus: new Map([[409, "conflict"]]),
    clientErrorCode: "upload_failed",
  },
};

/**
 * Bildet einen HTTP-Status auf einen der Codes oben ab -- die einzige Stelle,
 * an der das geschieht (Spec, "Dateioperationen").
 *
 * Alles, was nicht zugeordnet ist, wird `ocis_unavailable`: ein Status, den
 * dieses Modul nicht kennt, ist keine Aussage ueber die Anfrage, sondern eine
 * Antwort, die von oCIS so nicht kommen kann.
 */
export function filesErrorCodeForStatus(status: number, context: FilesRequestContext): string {
  const shared = SHARED_CODE_BY_STATUS.get(status);
  if (shared !== undefined) return shared;

  const { codeByStatus, clientErrorCode } = CONTEXTS[context];
  const specific = codeByStatus.get(status);
  if (specific !== undefined) return specific;

  if (clientErrorCode !== null && status >= 400 && status < 500) return clientErrorCode;
  return "ocis_unavailable";
}
