"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { useLocale, useT } from "@/i18n/useT";
import {
  GENOFFICE_CHANNEL,
  genofficeAppUrl,
  genofficeLanguage,
  genofficeVirtualPath,
  isGenOfficeMessage,
  type GenOfficeAppId,
} from "@/lib/office/genoffice";
import type { OfficeEditorApi } from "../office-editor-api";

type Props = {
  app: GenOfficeAppId;
  bytes: ArrayBuffer;
  fileName: string;
  /** Neu angelegtes Dokument: der Editor startet leer statt Bytes zu laden. */
  isNewDocument?: boolean;
  /** Der Editor kann im Browser nicht zurückschreiben (PDF, Folien). */
  readOnly?: boolean;
  editorRef?: Ref<OfficeEditorApi | null>;
  /** Renderer ist gescheitert — die Hülle nimmt ihren eigenen Editor. */
  onUnavailable?: (reason: string) => void;
  /** Datei, die im Editor selbst ausgewählt wurde, an die Hülle übergeben. */
  onAdoptFile?: (file: File) => void;
};

/**
 * Womit die App zum Speichern angestoßen wird. GenOffice benutzt dafür seine
 * eigenen Einstiegspunkte: docs und sheets hören auf Menübefehle, markdown auf
 * eine Speicheranfrage. Der Renderer erzeugt die Bytes und schickt sie über die
 * Brücke zurück — genau derselbe Weg wie im Desktop.
 */
const SAVE_TRIGGER: Record<GenOfficeAppId, { event: string; payload: Record<string, unknown> } | null> = {
  docs: { event: "menu", payload: { command: "save" } },
  sheets: { event: "menu", payload: { command: "save" } },
  markdown: { event: "saveRequest", payload: { mode: "save" } },
  slides: { event: "menu", payload: { command: "save" } },
  pdf: null,
};

/** So lange warten wir nach dem Speicheranstoß auf Bytes aus dem Renderer. */
const SAVE_TIMEOUT_MS = 8000;

/**
 * Ohne `ready` aus dem Iframe bleibt die Hülle auf „Dokument wird geladen“.
 * Fehlt das Bundle (404 auf index.html) oder scheitert die Brücke, fallen wir
 * nach dieser Frist auf den eigenen Editor zurück.
 */
export const GENOFFICE_READY_TIMEOUT_MS = 4000;

export function GenOfficeEditor({
  app,
  bytes,
  fileName,
  isNewDocument = false,
  readOnly = false,
  editorRef,
  onUnavailable,
  onAdoptFile,
}: Props) {
  const t = useT();
  const locale = useLocale();
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const onUnavailableRef = useRef(onUnavailable);
  onUnavailableRef.current = onUnavailable;
  const [ready, setReady] = useState(false);

  /** Letzter Stand aus dem Renderer; Rückfall ist das geladene Original. */
  const latestBytes = useRef<ArrayBuffer>(bytes);
  const pendingSave = useRef<((value: ArrayBuffer | null) => void) | null>(null);

  // Die Eigenschaften liegen in einer Ref, damit der Nachrichten-Listener nur
  // einmal hängt und der Renderer nicht bei jedem Elternrender neu lädt. Der
  // Listener liest sie erst in asynchronen Rückrufen, deshalb genügt es, sie
  // nach jedem Render nachzuziehen.
  const props = useRef({ bytes, fileName, isNewDocument, locale, onUnavailable, onAdoptFile });
  useEffect(() => {
    props.current = { bytes, fileName, isNewDocument, locale, onUnavailable, onAdoptFile };
  });

  useEffect(() => {
    latestBytes.current = bytes;
  }, [bytes]);

  const send = useCallback((message: Record<string, unknown>) => {
    const frame = frameRef.current?.contentWindow;
    if (!frame) return;
    frame.postMessage({ ...message, channel: GENOFFICE_CHANNEL }, window.location.origin);
  }, []);

  useEffect(() => {
    function respond(id: string, ok: boolean, value?: unknown, error?: string) {
      send({ kind: "response", id, ok, value, error });
    }

    function handleRequest(method: string, args: Record<string, unknown>): unknown {
      const current = props.current;
      const path = genofficeVirtualPath(current.fileName);

      switch (method) {
        case "getLanguage":
          return genofficeLanguage(current.locale);
        case "getTheme":
          return document.documentElement.classList.contains("dark") ? "dark" : "light";
        case "getRecentFiles":
          // Die Zuletzt-geöffnet-Liste führt die Simplave-Hülle, nicht der Editor.
          return [];
        case "getUsername":
          return "";
        case "getAiSettings":
          return { provider: "none", apiKeys: {} };

        case "isBlankDocument":
          return current.isNewDocument;
        case "openDocument":
          if (current.isNewDocument) return null;
          return {
            path,
            name: current.fileName,
            data: latestBytes.current,
            hash: "",
          };
        // Die Tabellen-App bekommt auch ein neu angelegtes Dokument als Datei:
        // Simplave legt dafür eine leere Arbeitsmappe an, und ihr Editor kann
        // ohne geöffnete Mappe nichts (Blätter, Speichern, Formeln fehlen).
        case "hasDocument":
          return true;
        case "readDocument":
          return { name: current.fileName, bytes: latestBytes.current };
        case "readBytes":
          return latestBytes.current;
        case "readText":
          return new TextDecoder().decode(latestBytes.current);

        case "writeBytes": {
          const written = args.bytes;
          if (written instanceof ArrayBuffer) acceptBytes(written);
          // Der Weg über den Server (Tabellen) liefert base64 statt Bytes.
          else if (typeof args.base64 === "string") acceptBytes(decodeBase64(args.base64));
          return { ok: true, path };
        }
        case "writeText": {
          const text = typeof args.text === "string" ? args.text : "";
          acceptBytes(new TextEncoder().encode(text).buffer as ArrayBuffer);
          return { ok: true, path };
        }

        case "adoptLocalFile": {
          // Die Hülle lädt die Datei neu; dieser Editor wird dabei ersetzt.
          const name = typeof args.name === "string" ? args.name : "";
          const picked = args.bytes;
          if (name && picked instanceof ArrayBuffer) {
            current.onAdoptFile?.(new File([picked], name));
          }
          return null;
        }
        case "downloadBytes": {
          downloadBase64(
            typeof args.base64 === "string" ? args.base64 : "",
            `${typeof args.name === "string" ? args.name : "export"}.${
              typeof args.extension === "string" ? args.extension : "bin"
            }`,
          );
          return { ok: true, path: "" };
        }
        default:
          return null;
      }
    }

    function acceptBytes(next: ArrayBuffer) {
      latestBytes.current = next;
      const resolve = pendingSave.current;
      if (resolve) {
        pendingSave.current = null;
        resolve(next);
      }
    }

    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (event.source !== frameRef.current?.contentWindow) return;
      if (!isGenOfficeMessage(event.data)) return;
      const message = event.data;

      if (message.kind === "ready") {
        send({ kind: "host-ready" });
        setReady(true);
        return;
      }
      if (message.kind === "notify") {
        if (message.event === "error") {
          const reason = message.payload?.message;
          props.current.onUnavailable?.(typeof reason === "string" ? reason : "renderer");
        }
        return;
      }
      if (message.kind === "request") {
        try {
          respond(message.id, true, handleRequest(message.method, message.args));
        } catch (error) {
          respond(message.id, false, undefined, error instanceof Error ? error.message : "failed");
        }
      }
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [send]);

  useEffect(() => {
    if (ready) return;
    const timer = window.setTimeout(() => {
      onUnavailableRef.current?.("timeout");
    }, GENOFFICE_READY_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [ready, app, fileName]);

  useImperativeHandle(editorRef, () => ({
    async getBytes() {
      const trigger = readOnly ? null : SAVE_TRIGGER[app];
      if (!trigger || !ready) return latestBytes.current;

      const collected = await new Promise<ArrayBuffer | null>((resolve) => {
        pendingSave.current = resolve;
        send({ kind: "event", event: trigger.event, payload: trigger.payload });
        window.setTimeout(() => {
          if (pendingSave.current === resolve) {
            // Kein Rückschreiben: der Renderer sah nichts zu speichern.
            pendingSave.current = null;
            resolve(null);
          }
        }, SAVE_TIMEOUT_MS);
      });

      return collected ?? latestBytes.current;
    },
  }));

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {!ready ? (
        <p className="absolute inset-0 z-10 flex items-center justify-center bg-[var(--shell-card-bg)] p-6 text-sm text-[var(--shell-text-secondary)]">
          {t("office.loading")}
        </p>
      ) : null}
      <iframe
        ref={frameRef}
        src={genofficeAppUrl(app)}
        title={fileName || t("office.title")}
        className="h-full min-h-0 w-full flex-1 border-0"
        // Gleiche Herkunft: die Brücke braucht postMessage und contentWindow.
        sandbox="allow-scripts allow-same-origin allow-downloads allow-modals allow-popups"
      />
    </div>
  );
}

function decodeBase64(base64: string): ArrayBuffer {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

function downloadBase64(base64: string, fileName: string): void {
  if (!base64) return;
  const bytes = new Uint8Array(decodeBase64(base64));
  const url = URL.createObjectURL(new Blob([bytes]));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
