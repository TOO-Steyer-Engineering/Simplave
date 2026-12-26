/**
 * Welche GenOffice-Editoren EasyERP einbindet und welche Browser-Globals ihr
 * Renderer erwartet. Die Namen stammen aus apps/<app>/src/preload/index.ts
 * (contextBridge.exposeInMainWorld) im gepinnten GenOffice-Release.
 */

export const GENOFFICE_RELEASE = "v0.7.512";

export const GENOFFICE_APPS = [
  {
    id: "docs",
    /** Dateiarten, die dieser Editor übernimmt */
    kinds: ["docx", "doc"],
    /** Globals, die die Bridge im Iframe bereitstellen muss */
    globals: ["desktop", "projectApi"],
    /** Der Renderer hält das Dokumentmodell selbst (docx-engine) */
    rendererComplete: true,
  },
  {
    id: "sheets",
    kinds: ["xlsx", "xls", "csv"],
    globals: ["desktopApi", "projectApi"],
    /** Öffnen/Speichern von xlsx läuft im Desktop über einen Rust-Sidecar */
    rendererComplete: false,
  },
  {
    id: "slides",
    kinds: ["pptx", "ppt"],
    globals: ["slidesApi", "desktop", "projectApi"],
    /** Folienmodell und Rendering liegen im Electron-Hauptprozess */
    rendererComplete: false,
  },
  {
    id: "pdf",
    kinds: ["pdf"],
    globals: ["pdfApi"],
    /** Anzeigen geht im Renderer (pdf.js), Speichern komponiert der Hauptprozess */
    rendererComplete: false,
  },
  {
    id: "markdown",
    kinds: ["markdown", "text"],
    globals: ["markdownApi", "projectApi"],
    rendererComplete: true,
  },
];

export function genofficeAppForKind(kind) {
  return GENOFFICE_APPS.find((app) => app.kinds.includes(kind)) ?? null;
}
