/** pdfjs-dist liefert keine Typen für das Worker-Modul; es wird nur als Objekt übergeben. */
declare module "pdfjs-dist/legacy/build/pdf.worker.mjs" {
  export const WorkerMessageHandler: unknown;
}
