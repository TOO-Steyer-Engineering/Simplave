/**
 * Umwandlung zwischen dem rohen Postgres-bytea-Wert von
 * notes.notes.ydoc_state und Yjs-Bytes -- browsertauglich (kein Buffer, kein
 * Node-Kernmodul).
 *
 * Zuvor lagen beide Funktionen als lokale Helfer in NoteEditor.tsx. Seit es
 * zwei Editor-Komponenten gibt (den BlockSuite-Editor und die
 * Nur-Lese-Ansicht fuer Altbestand), teilen sie sich diese eine Fassung --
 * zwei Kopien derselben Kodierungsformel wuerden ueber die Zeit
 * auseinanderlaufen.
 */

/**
 * PostgREST liefert bytea als Hex-String im Postgres-Format ("\x1a2b..."),
 * nicht als Base64 -- dieselbe, gegen die echte Datenbank verifizierte
 * Erkenntnis wie im decodeState-Kommentar in actions.ts. Der Base64-Zweig
 * bleibt als Rueckfallebene, falls PostgREST das Format je aendert.
 */
export function decodeYdocState(raw: string | null): Uint8Array | null {
  if (!raw) return null;
  if (raw.startsWith("\\x")) {
    const hex = raw.slice(2);
    const bytes = new Uint8Array(Math.floor(hex.length / 2));
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
    }
    return bytes;
  }
  const bin = atob(raw);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/**
 * `btoa(String.fromCharCode(...bytes))` wirft `RangeError: Maximum call
 * stack size exceeded`, sobald das Update gross genug wird (gemessen: ab
 * ca. 125.000 Byte) -- `...bytes` reicht jedes Byte als eigenes
 * Funktionsargument durch, und die Aufrufstapel-Grenze der Engine schlaegt
 * zu. Ein laengeres Dokument einfuegen genuegt, um das auszuloesen. In
 * Bloecken durchreichen umgeht das: jeder Block bleibt weit unter der Grenze.
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const CHUNK_SIZE = 8_192;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
    const chunk = bytes.subarray(offset, offset + CHUNK_SIZE);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}
