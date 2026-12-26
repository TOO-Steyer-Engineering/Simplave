/** Gespeicherte Skizze eines Designbook-Boards. Absichtlich klein: keine Zeiger, keine Mitbearbeiter. */

export const DESIGNBOARD_DOCUMENT_MAX_CHARS = 1_500_000;
export const DESIGNBOARD_TITLE_MAX_LENGTH = 200;

export type DesignboardDocument = {
  elements: unknown[];
  files: Record<string, unknown>;
  appState: {
    viewBackgroundColor?: string;
    gridSize?: number | null;
    zoom?: { value: number };
    scrollX?: number;
    scrollY?: number;
  };
};

export function emptyDesignboardDocument(): DesignboardDocument {
  return { elements: [], files: {}, appState: {} };
}

export function normalizeDesignboardTitle(raw: string): string {
  return raw.replace(/\s+/gu, " ").trim().slice(0, DESIGNBOARD_TITLE_MAX_LENGTH);
}

function pickAppState(raw: unknown): DesignboardDocument["appState"] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const app = raw as Record<string, unknown>;
  const zoom = app.zoom;
  const zoomValue =
    zoom && typeof zoom === "object" && !Array.isArray(zoom)
      ? (zoom as { value?: unknown }).value
      : undefined;
  return {
    ...(typeof app.viewBackgroundColor === "string"
      ? { viewBackgroundColor: app.viewBackgroundColor }
      : {}),
    ...(typeof app.gridSize === "number" || app.gridSize === null
      ? { gridSize: app.gridSize as number | null }
      : {}),
    ...(typeof zoomValue === "number" ? { zoom: { value: zoomValue } } : {}),
    ...(typeof app.scrollX === "number" ? { scrollX: app.scrollX } : {}),
    ...(typeof app.scrollY === "number" ? { scrollY: app.scrollY } : {}),
  };
}

/** Liefert null, wenn die Skizze keine Elementliste ist oder das Größenlimit sprengt. */
export function parseDesignboardDocument(raw: unknown): DesignboardDocument | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  if (!Array.isArray(record.elements)) return null;
  const files =
    record.files && typeof record.files === "object" && !Array.isArray(record.files)
      ? (record.files as Record<string, unknown>)
      : {};
  const document: DesignboardDocument = {
    elements: record.elements,
    files,
    appState: pickAppState(record.appState),
  };
  if (JSON.stringify(document).length > DESIGNBOARD_DOCUMENT_MAX_CHARS) return null;
  return document;
}

export function captureDesignboardDocument(
  elements: readonly unknown[],
  appState: unknown,
  files: unknown,
): DesignboardDocument | null {
  return parseDesignboardDocument({
    elements,
    appState,
    files: files && typeof files === "object" ? files : {},
  });
}
