/**
 * Schmale Typen für jsdom (das Paket bringt keine mit, @types/jsdom ist nicht installiert).
 * Genutzt in src/lib/pdf/html-print-normalize.ts für Selektor-Abgleich ohne Skripte.
 */
declare module "jsdom" {
  export class JSDOM {
    constructor(html?: string, options?: Record<string, unknown>);
    readonly window: Window & typeof globalThis;
    serialize(): string;
  }
}
