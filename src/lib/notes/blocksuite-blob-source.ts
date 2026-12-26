/**
 * Blob-Speicher des BlockSuite-Editors, angebunden an die rechtepruefende
 * Route /api/notes/blocksuite-blobs/[noteId]/[key].
 *
 * Ohne eine solche Quelle nutzt BlockSuite einen reinen Speicher-im-Arbeits-
 * speicher: ein eingefuegtes Bild waere nach dem Neuladen weg, obwohl der
 * Block es weiter referenziert. Siehe blocksuite-blobs.ts fuer die
 * Ablage-Entscheidungen.
 *
 * Nur im Browser verwenden.
 */

/**
 * Strukturell zu @blocksuite/sync' BlobSource. Bewusst nachgebildet statt
 * importiert: dieses Modul soll ohne einen (schweren, DOM-erwartenden)
 * @blocksuite-Import ladbar bleiben.
 */
export type NotesBlobSourceLike = {
  name: string;
  readonly: boolean;
  get: (key: string) => Promise<Blob | null>;
  set: (key: string, value: Blob) => Promise<string>;
  delete: (key: string) => Promise<void>;
  list: () => Promise<string[]>;
};

export function createNotesBlobSource(
  noteId: string,
  canWrite: boolean,
): NotesBlobSourceLike {
  const url = (key: string) => `/api/notes/blocksuite-blobs/${noteId}/${encodeURIComponent(key)}`;

  return {
    name: "easyerp-notes",
    readonly: !canWrite,

    async get(key) {
      const response = await fetch(url(key));
      if (!response.ok) return null;
      return await response.blob();
    },

    async set(key, value) {
      if (!canWrite) throw new Error("notes: kein Schreibrecht fuer Blobs");
      const response = await fetch(url(key), {
        method: "PUT",
        headers: { "Content-Type": value.type || "application/octet-stream" },
        body: value,
      });
      if (!response.ok) {
        // Der Editor faengt das und zeigt das Bild nicht als eingefuegt an --
        // besser als ein Block, der auf nie gespeicherte Bytes zeigt.
        throw new Error(`notes: Blob konnte nicht gespeichert werden (${response.status})`);
      }
      return key;
    },

    async delete() {
      // Bewusst folgenlos -- die Route bietet kein DELETE an. Begruendung im
      // Kopfkommentar der Route: ein rueckgaengig gemachtes Loeschen braucht
      // die Bytes wieder, und ein verwaister Blob kostet nur Speicher.
    },

    async list() {
      // Wird nur von der Muellsammlung der Sync-Engine gebraucht, die hier
      // nicht laeuft.
      return [];
    },
  };
}
