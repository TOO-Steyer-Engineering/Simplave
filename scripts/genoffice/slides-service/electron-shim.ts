/**
 * Electron-Attrappe für den Folien-Hauptprozess von GenOffice.
 *
 * `slides-main.ts` ist rund 4.200 Zeilen Foliemodell: pptx lesen, Render-Bäume
 * bauen, Bearbeitungen anwenden, pptx zurückschreiben. All das ist gewöhnliches
 * Node — nur erreichbar über Electron. Das Modul importiert `electron`,
 * registriert ~150 IPC-Kanäle und schlägt Fenster, Menüs und Dateidialoge an.
 *
 * Diese Datei stellt genau so viel von `electron` bereit, dass jenes Modul lädt
 * und seine Kanäle registriert. Der Dienst ruft die Kanäle danach direkt auf.
 * Der Weg über eine Attrappe ist der ehrlichere als 150 Kanäle nachzubauen:
 * die Foliemlogik bleibt Wort für Wort die von GenOffice, und ein
 * Release-Wechsel kostet einen neuen Bündel-Lauf statt einer Nachpflege.
 *
 * Was hier bewusst leer bleibt: Fenster, Menüs, Dateidialoge, Drucken,
 * Bildschirmaufnahme, Präsentationsmodus, Zwischenablage des Betriebssystems.
 * Diese Wege gehören im ERP in den Browser, nicht auf den Server.
 */
import { EventEmitter } from "node:events";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/* ------------------------------------------------------------------- ipcMain */

export type IpcHandler = (event: FakeIpcEvent, ...args: unknown[]) => unknown;

const handlers = new Map<string, IpcHandler>();
const listeners = new Map<string, IpcHandler[]>();

export interface FakeIpcEvent {
  readonly sender: FakeWebContents;
  readonly frameId: number;
  readonly processId: number;
  returnValue?: unknown;
}

export const ipcMain = {
  handle(channel: string, handler: IpcHandler): void {
    handlers.set(channel, handler);
  },
  handleOnce(channel: string, handler: IpcHandler): void {
    handlers.set(channel, handler);
  },
  removeHandler(channel: string): void {
    handlers.delete(channel);
  },
  on(channel: string, handler: IpcHandler): typeof ipcMain {
    const list = listeners.get(channel) ?? [];
    list.push(handler);
    listeners.set(channel, list);
    return ipcMain;
  },
  once(channel: string, handler: IpcHandler): typeof ipcMain {
    return ipcMain.on(channel, handler);
  },
  removeAllListeners(channel?: string): typeof ipcMain {
    if (channel) listeners.delete(channel);
    else listeners.clear();
    return ipcMain;
  },
};

/** Kanäle, die GenOffice registriert hat — für Diagnose und Prüfläufe. */
export function registeredChannels(): string[] {
  return [...handlers.keys()].sort();
}

export function hasChannel(channel: string): boolean {
  return handlers.has(channel) || listeners.has(channel);
}

/** Ruft einen `ipcMain.handle`-Kanal auf, als käme der Aufruf vom Renderer. */
export async function invokeChannel(
  sender: FakeWebContents,
  channel: string,
  args: readonly unknown[],
): Promise<unknown> {
  const handler = handlers.get(channel);
  if (handler) {
    const event: FakeIpcEvent = { sender, frameId: 1, processId: 1 };
    return await handler(event, ...args);
  }
  const list = listeners.get(channel);
  if (list?.length) {
    const event: FakeIpcEvent = { sender, frameId: 1, processId: 1 };
    for (const listener of list) await listener(event, ...args);
    return undefined;
  }
  throw new Error(`Unbekannter Kanal: ${channel}`);
}

/* -------------------------------------------------------------- webContents */

/**
 * Ein Renderer, den es nicht gibt.
 *
 * GenOffice schlüsselt seine Sitzungen über `webContents.id` und schickt
 * Ereignisse mit `send`. Beides brauchen wir: die Kennung als Sitzungsschlüssel,
 * die Ereignisse als Warteschlange, die der Browser abholt.
 */
export class FakeWebContents extends EventEmitter {
  private static nextId = 1;

  readonly id: number;
  /** Ereignisse des Hauptprozesses, bis der Browser sie abholt. */
  readonly outbox: { channel: string; args: unknown[] }[] = [];

  constructor() {
    super();
    this.id = FakeWebContents.nextId++;
    contentsById.set(this.id, this);
  }

  send(channel: string, ...args: unknown[]): void {
    // Mehr als das Nötigste zu sammeln würde nur Speicher kosten: nach ein paar
    // hundert Ereignissen hat niemand mehr Interesse an den ältesten.
    if (this.outbox.length > 200) this.outbox.shift();
    this.outbox.push({ channel, args });
  }

  /**
   * Im Desktop lässt GenOffice hier Code im Renderer laufen, um Textbreiten mit
   * `measureText` nachzumessen (shaped-metrics.ts). Ohne Renderer bleibt es beim
   * Ergebnis von HarfBuzz — bei arabischer oder thailändischer Schrift kann die
   * Zeilenumbruchstelle dadurch geringfügig abweichen.
   */
  executeJavaScript(): Promise<unknown> {
    return Promise.reject(new Error("Kein Renderer im Dienst"));
  }

  isDestroyed(): boolean {
    return false;
  }

  isLoading(): boolean {
    return false;
  }

  focus(): void {}
  reload(): void {}
  forcefullyCrashRenderer(): void {}
  getOSProcessId(): number {
    return process.pid;
  }
  setZoomFactor(): void {}
  insertCSS(): Promise<string> {
    return Promise.resolve("");
  }
  print(): void {}
  printToPDF(): Promise<Buffer> {
    return Promise.reject(new Error("Drucken gehört in den Browser"));
  }
  get session(): typeof fakeSession {
    return fakeSession;
  }
}

const contentsById = new Map<number, FakeWebContents>();

export const webContents = {
  fromId(id: number): FakeWebContents | undefined {
    return contentsById.get(id);
  },
  getAllWebContents(): FakeWebContents[] {
    return [...contentsById.values()];
  },
};

export function forgetWebContents(sender: FakeWebContents): void {
  contentsById.delete(sender.id);
}

/* ---------------------------------------------------------------------- app */

/**
 * Wohin GenOffice schreiben darf.
 *
 * Im Desktop sind das die Ordner des Benutzerkontos. Hier ist es ein Ordner
 * unter TMP, den der Dienst allein benutzt: Zuletzt-geöffnet-Listen und
 * Absturzkopien landen dort und interessieren niemanden weiter.
 */
const dataRoot = process.env.GENOFFICE_SLIDES_DATA ?? join(tmpdir(), "easyerp-genoffice-slides");

function pathFor(name: string): string {
  const dir = name === "temp" ? join(dataRoot, "temp") : join(dataRoot, name);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export const app = {
  getPath: pathFor,
  setPath(): void {},
  getName(): string {
    return "Simplave Office";
  },
  getVersion(): string {
    return "0.0.0";
  },
  getLocale(): string {
    return process.env.GENOFFICE_SLIDES_LOCALE ?? "de-DE";
  },
  getAppPath(): string {
    return dataRoot;
  },
  whenReady(): Promise<void> {
    return Promise.resolve();
  },
  isReady(): boolean {
    return true;
  },
  on(): typeof app {
    return app;
  },
  once(): typeof app {
    return app;
  },
  requestSingleInstanceLock(): boolean {
    return true;
  },
  quit(): void {},
  exit(): void {},
  focus(): void {},
  getAppMetrics(): unknown[] {
    return [];
  },
  getGPUFeatureStatus(): Record<string, string> {
    return {};
  },
  setAboutPanelOptions(): void {},
  commandLine: { appendSwitch(): void {}, hasSwitch(): boolean { return false; } },
  dock: { hide(): void {}, show(): void {} },
};

/* ------------------------------------------------- Fenster, Menüs, Dialoge */

/** Alles, was ein Fenster bräuchte, gibt es hier nicht. */
class FakeBrowserWindow extends EventEmitter {
  readonly webContents = new FakeWebContents();
  static getAllWindows(): FakeBrowserWindow[] {
    return [];
  }
  static getFocusedWindow(): null {
    return null;
  }
  static fromWebContents(): null {
    return null;
  }
  loadFile(): Promise<void> {
    return Promise.resolve();
  }
  loadURL(): Promise<void> {
    return Promise.resolve();
  }
  show(): void {}
  hide(): void {}
  close(): void {}
  destroy(): void {}
  isDestroyed(): boolean {
    return true;
  }
  setFullScreen(): void {}
  isFullScreen(): boolean {
    return false;
  }
  setVibrancy(): void {}
  setBounds(): void {}
  getBounds(): { x: number; y: number; width: number; height: number } {
    return { x: 0, y: 0, width: 0, height: 0 };
  }
  setMenuBarVisibility(): void {}
}

export const BrowserWindow = FakeBrowserWindow;
export const WebContentsView = FakeBrowserWindow;

export const Menu = {
  buildFromTemplate(): Record<string, unknown> {
    return { append(): void {}, popup(): void {}, items: [] };
  },
  setApplicationMenu(): void {},
  getApplicationMenu(): null {
    return null;
  },
};

export const MenuItem = class {};

/**
 * Dateidialoge beantwortet die Weboberfläche: sie schickt Bytes, und sie
 * entscheidet, wohin gespeichert wird. Hier heißt jeder Dialog „abgebrochen".
 */
export const dialog = {
  showOpenDialog(): Promise<{ canceled: true; filePaths: never[] }> {
    return Promise.resolve({ canceled: true, filePaths: [] });
  },
  showOpenDialogSync(): undefined {
    return undefined;
  },
  showSaveDialog(): Promise<{ canceled: true; filePath: undefined }> {
    return Promise.resolve({ canceled: true, filePath: undefined });
  },
  showSaveDialogSync(): undefined {
    return undefined;
  },
  showMessageBox(): Promise<{ response: number; checkboxChecked: boolean }> {
    return Promise.resolve({ response: 0, checkboxChecked: false });
  },
  showMessageBoxSync(): number {
    return 0;
  },
  showErrorBox(): void {},
};

/* ------------------------------------------------------------------ Übriges */

export const clipboard = {
  readText(): string {
    return "";
  },
  writeText(): void {},
  readHTML(): string {
    return "";
  },
  writeHTML(): void {},
  readImage(): FakeNativeImage {
    return new FakeNativeImage();
  },
  writeImage(): void {},
  read(): string {
    return "";
  },
  write(): void {},
  clear(): void {},
  availableFormats(): string[] {
    return [];
  },
};

class FakeNativeImage {
  isEmpty(): boolean {
    return true;
  }
  getSize(): { width: number; height: number } {
    return { width: 0, height: 0 };
  }
  toPNG(): Buffer {
    return Buffer.alloc(0);
  }
  toJPEG(): Buffer {
    return Buffer.alloc(0);
  }
  toDataURL(): string {
    return "";
  }
  resize(): FakeNativeImage {
    return this;
  }
}

export const nativeImage = {
  createFromBuffer(): FakeNativeImage {
    return new FakeNativeImage();
  },
  createFromPath(): FakeNativeImage {
    return new FakeNativeImage();
  },
  createFromDataURL(): FakeNativeImage {
    return new FakeNativeImage();
  },
  createEmpty(): FakeNativeImage {
    return new FakeNativeImage();
  },
  createThumbnailFromPath(): Promise<FakeNativeImage> {
    return Promise.reject(new Error("Keine Vorschaubilder ohne Betriebssystem-Integration"));
  },
};

export const shell = {
  openExternal(): Promise<void> {
    return Promise.resolve();
  },
  openPath(): Promise<string> {
    return Promise.resolve("");
  },
  showItemInFolder(): void {},
  beep(): void {},
};

const fakeSession = {
  setDisplayMediaRequestHandler(): void {},
  resolveProxy(): Promise<string> {
    return Promise.resolve("DIRECT");
  },
  setPermissionRequestHandler(): void {},
  clearCache(): Promise<void> {
    return Promise.resolve();
  },
  webRequest: { onBeforeSendHeaders(): void {}, onHeadersReceived(): void {} },
};

export const session = {
  defaultSession: fakeSession,
  fromPartition(): typeof fakeSession {
    return fakeSession;
  },
};

export const desktopCapturer = {
  getSources(): Promise<never[]> {
    return Promise.resolve([]);
  },
};

export const screen = {
  getAllDisplays(): unknown[] {
    return [];
  },
  getPrimaryDisplay(): { bounds: { x: number; y: number; width: number; height: number } } {
    return { bounds: { x: 0, y: 0, width: 1280, height: 720 } };
  },
  getCursorScreenPoint(): { x: number; y: number } {
    return { x: 0, y: 0 };
  },
  on(): void {},
};

/** GenOffice benutzt Chromiums Netzwerkstack als Rückfall; Node kann das auch. */
export const net = {
  fetch: (input: string, init?: unknown): Promise<Response> =>
    fetch(input, init as RequestInit | undefined),
};

export const powerSaveBlocker = {
  start(): number {
    return 0;
  },
  stop(): void {},
  isStarted(): boolean {
    return false;
  },
};

export const globalShortcut = {
  register(): boolean {
    return false;
  },
  unregister(): void {},
  unregisterAll(): void {},
};

export const nativeTheme = {
  shouldUseDarkColors: false,
  themeSource: "system",
  on(): void {},
};

export const protocol = {
  handle(): void {},
  registerSchemesAsPrivileged(): void {},
};

export const ipcRenderer = {
  invoke(): Promise<never> {
    return Promise.reject(new Error("Kein Renderer im Dienst"));
  },
  send(): void {},
  on(): void {},
};

export const contextBridge = { exposeInMainWorld(): void {} };
export const webUtils = { getPathForFile(): string { return ""; } };

export default {
  app,
  BrowserWindow,
  clipboard,
  contextBridge,
  desktopCapturer,
  dialog,
  globalShortcut,
  ipcMain,
  ipcRenderer,
  Menu,
  MenuItem,
  nativeImage,
  nativeTheme,
  net,
  powerSaveBlocker,
  protocol,
  screen,
  session,
  shell,
  webContents,
  WebContentsView,
  webUtils,
};
