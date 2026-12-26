/**
 * Pfad- und Kennungsbildung fuer WebDAV.
 *
 * Space-Kennungen enthalten `$`, Element-Kennungen zusaetzlich `!`. Beide
 * muessen kodiert werden -- das ist die haeufigste Fehlerquelle an dieser
 * Schnittstelle und liegt deshalb an genau einer Stelle mit Test, nicht
 * verstreut an jedem Aufruf.
 *
 * Das Modul ist eine Grenze, keine Zeichenketten-Hilfe: was hier durchkommt,
 * wird zu einem Zugriff. Zwei Zusagen tragen sie:
 *
 * 1. Eingaben werden nie dekodiert, nur geprueft. Der Rueckgabewert ist der
 *    Eingabename -- eine Dekodierung wuerde die Adresse auf eine andere Datei
 *    zeigen lassen als die gemeinte.
 * 2. Ausgaben werden vollstaendig kodiert: alles ausser den ungeschuetzten
 *    Zeichen aus RFC 3986. `encodeURIComponent` allein reicht dafuer nicht, es
 *    laesst `! ' ( ) *` stehen -- und `!` steht in jeder Element-Kennung.
 */
export class FilesPathError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.name = "FilesPathError";
    this.code = code;
  }
}

/**
 * Mehr Runden braucht kein Name, den ein Mensch vergibt. Wer sie ausschoepft,
 * bekommt eine Abweisung statt einer ungeprueften Adresse.
 */
const MAX_DECODE_ROUNDS = 8;

const FORBIDDEN_IN_NAME = /[/\\\0]/u;

/**
 * Ein Name darf weder ein Trenner noch ein Verzeichnisverweis sein -- auch dann
 * nicht, wenn er es erst nach dem Dekodieren wird.
 *
 * Die Pruefung laeuft ueber jede Dekodierungsrunde, weil ein `..` sich kodiert
 * (`%2e%2e`), doppelt kodiert (`%252e%252e`) oder gemischt (`.%2e`) schreiben
 * laesst. Das ist nicht theoretisch: das URL-Parsen nach WHATWG -- also das von
 * `fetch` -- loest `%2e%2e` als Verzeichnisverweis auf und verlaesst damit sogar
 * den Space.
 *
 * Bricht das Dekodieren ab, ist die Zeichenkette keine gueltige
 * Prozentkodierung und damit ein Literal: ein Name wie `Rabatt 50%.pdf` ist
 * erlaubt und wird beim Bauen der Adresse kodiert.
 */
function assertSafeName(name: string, code: string): void {
  let current = name;
  for (let round = 0; round < MAX_DECODE_ROUNDS; round += 1) {
    if (current === "" || current === "." || current === "..") throw new FilesPathError(code);
    if (FORBIDDEN_IN_NAME.test(current)) throw new FilesPathError(code);

    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return;
    }
    if (decoded === current) return;
    current = decoded;
  }
  throw new FilesPathError(code);
}

/**
 * Kodiert ein Pfadsegment auf die ungeschuetzten Zeichen aus RFC 3986.
 *
 * Ueber `encodeURIComponent` hinaus fallen die Unterbegrenzer `! ' ( ) *`. Ohne
 * diesen Zusatz bliebe das `!` jeder Element-Kennung unkodiert -- die Spec
 * verlangt es kodiert (Abschnitt "Am laufenden Dienst geprueft").
 *
 * Auch der Graph-Client baut damit seine Pfadsegmente: Space- und
 * Element-Kennungen stehen dort in derselben Form in der Adresse.
 */
export function encodeSegment(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/gu,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function normalizeRelativePath(input: string): string {
  // Ein einzelner fuehrender Schraegstrich wird entschaerft statt abgewiesen --
  // das Ergebnis ist relativ zum Space. Jeder weitere erzeugt ein leeres
  // Segment und faellt damit unten durch.
  const relative = input.startsWith("/") ? input.slice(1) : input;
  if (relative === "") return "";
  for (const segment of relative.split("/")) {
    assertSafeName(segment, "invalid_path");
  }
  return relative;
}

export function webdavUrl(baseUrl: string, driveId: string, relativePath: string): string {
  const base = baseUrl.replace(/\/+$/u, "");
  // Die Kennung wird hier nur kodiert, nicht geprueft: dass sie der Person
  // gehoert, entscheidet die Space-Aufloesung. Die Kodierung haelt sie in
  // einem einzigen Pfadsegment, egal was in ihr steht.
  const drive = encodeSegment(driveId);
  const path = normalizeRelativePath(relativePath);
  const encoded = path === "" ? "" : path.split("/").map(encodeSegment).join("/");
  return `${base}/dav/spaces/${drive}/${encoded}`;
}

export function parentPathOf(relativePath: string): string {
  const path = normalizeRelativePath(relativePath);
  const index = path.lastIndexOf("/");
  return index === -1 ? "" : path.slice(0, index);
}

export function joinRelativePath(parent: string, name: string): string {
  assertSafeName(name, "invalid_name");
  const base = normalizeRelativePath(parent);
  return normalizeRelativePath(base === "" ? name : `${base}/${name}`);
}
