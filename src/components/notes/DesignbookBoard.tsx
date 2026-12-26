"use client";

import { useEffect, useRef, useState } from "react";
import { Excalidraw, MainMenu } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import "./designbook-board.css";

import { useI18n } from "@/i18n/I18nProvider";
import { captureDesignboardDocument, type DesignboardDocument } from "@/lib/designbook/board-document";

const SAVE_DELAY_MS = 800;

function shellTheme(): "light" | "dark" {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function DesignbookBoard({
  document: initialDocument,
  active,
  onSave,
}: {
  document: DesignboardDocument;
  active: boolean;
  onSave: (document: DesignboardDocument) => Promise<boolean>;
}) {
  const { t } = useI18n();
  const apiRef = useRef<{
    refresh: () => void;
    toggleSidebar: (opts: { name: "default"; tab: "library"; force?: boolean }) => boolean;
  } | null>(null);
  const savedRef = useRef(JSON.stringify(initialDocument));
  const timerRef = useRef<number | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(shellTheme);

  useEffect(() => {
    const sync = () => setTheme(shellTheme());
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!active) return;
    const frame = window.requestAnimationFrame(() => apiRef.current?.refresh());
    return () => window.cancelAnimationFrame(frame);
  }, [active]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div className="designbook-board h-full min-h-0 w-full">
      <Excalidraw
        excalidrawAPI={(api) => {
          apiRef.current = api;
        }}
        theme={theme}
        initialData={{
          elements: initialDocument.elements as never,
          files: initialDocument.files as never,
          appState: initialDocument.appState as never,
        }}
        UIOptions={{
          canvasActions: {
            toggleTheme: false,
            loadScene: false,
            saveToActiveFile: false,
          },
        }}
        onChange={(elements, appState, files) => {
          const next = captureDesignboardDocument(elements, appState, files);
          if (!next) return;
          const serialized = JSON.stringify(next);
          if (serialized === savedRef.current) return;
          if (timerRef.current) window.clearTimeout(timerRef.current);
          timerRef.current = window.setTimeout(() => {
            void onSave(next).then((ok) => {
              if (ok) savedRef.current = serialized;
            });
          }, SAVE_DELAY_MS);
        }}
      >
        <MainMenu>
          <MainMenu.DefaultItems.SaveToActiveFile />
          <MainMenu.DefaultItems.SaveAsImage />
          <MainMenu.DefaultItems.SearchMenu />
          <MainMenu.Item
            onSelect={() => {
              apiRef.current?.toggleSidebar({ name: "default", tab: "library", force: true });
            }}
          >
            {t("notes.designbook.library")}
          </MainMenu.Item>
          <MainMenu.DefaultItems.ClearCanvas />
        </MainMenu>
      </Excalidraw>
    </div>
  );
}
