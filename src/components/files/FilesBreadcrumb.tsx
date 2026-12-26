"use client";

/**
 * Der Weg von der Wurzel des Bereichs bis zum offenen Ordner.
 *
 * Gebaut wird er aus `path` und sonst nichts -- der Pfad ist die einzige
 * Wahrheit ueber die Stelle, an der die Person steht, und er ist dekodiert
 * (Spec, "Dateioperationen"). Ein Klick meldet den Teilpfad bis einschliesslich
 * des angeklickten Abschnitts; die Wurzel meldet den leeren Pfad.
 *
 * Der letzte Abschnitt ist kein Knopf: er fuehrt dorthin, wo man schon ist.
 */

import { Fragment, useRef, useState, type DragEvent, type MutableRefObject } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  FILES_DROP_TARGET_HIGHLIGHT_CLASS,
  FILES_ENTRY_DRAG_MIME,
  isAcceptedFilesDropTarget,
  isInvalidInternalMove,
  parseFilesEntryDrag,
} from "@/lib/files/files-entry-drag";
import { cn } from "@/lib/utils";

function hasOsFiles(event: DragEvent): boolean {
  const types = event.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).includes("Files");
}

function filesFromDrop(event: DragEvent): File[] {
  const transfer = event.dataTransfer;
  if (!transfer) return [];
  const fromList = transfer.files ? Array.from(transfer.files) : [];
  const fromItems =
    transfer.items && fromList.length === 0
      ? Array.from(transfer.items)
          .filter((item) => item.kind === "file")
          .map((item) => item.getAsFile())
          .filter((file): file is File => file !== null)
      : [];
  return [...fromList, ...fromItems].filter((file) => {
    const relative = file.webkitRelativePath;
    return !relative || relative === file.name;
  });
}

type DropHighlightState = {
  dropHighlight: string | null;
  dropDepthRef: MutableRefObject<number>;
  dropTargetRef: MutableRefObject<string | null>;
  clearDropHighlight: () => void;
  setDropHighlight: (target: string) => void;
};

function breadcrumbDropHandlers(
  targetFolder: string,
  canDrop: boolean,
  highlight: DropHighlightState,
  onDropOsFiles?: (files: File[], targetFolder: string) => void,
  onInternalDrop?: (fromPath: string, targetFolder: string) => void,
) {
  if (!canDrop) return {};

  const handleDragEnter = (event: DragEvent) => {
    if (!isAcceptedFilesDropTarget(event, targetFolder)) return;
    event.preventDefault();
    event.stopPropagation();
    if (highlight.dropTargetRef.current !== targetFolder) {
      highlight.dropDepthRef.current = 0;
      highlight.dropTargetRef.current = targetFolder;
    }
    highlight.dropDepthRef.current += 1;
    highlight.setDropHighlight(targetFolder);
  };

  const handleDragLeave = (event: DragEvent) => {
    if (highlight.dropTargetRef.current !== targetFolder) return;
    event.preventDefault();
    event.stopPropagation();
    highlight.dropDepthRef.current -= 1;
    if (highlight.dropDepthRef.current <= 0) highlight.clearDropHighlight();
  };

  const handleDragOver = (event: DragEvent) => {
    if (!isAcceptedFilesDropTarget(event, targetFolder)) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    highlight.clearDropHighlight();

    if (hasOsFiles(event)) {
      const files = filesFromDrop(event);
      if (files.length > 0) onDropOsFiles?.(files, targetFolder);
      return;
    }

    const payload = parseFilesEntryDrag(event.dataTransfer.getData(FILES_ENTRY_DRAG_MIME));
    if (!payload || isInvalidInternalMove(payload.path, targetFolder)) return;

    onInternalDrop?.(payload.path, targetFolder);
  };

  return {
    onDragEnter: handleDragEnter,
    onDragLeave: handleDragLeave,
    onDragOver: handleDragOver,
    onDrop: handleDrop,
  };
}

function dropTargetButtonClass(active: boolean): string {
  return cn("ui-link", active && FILES_DROP_TARGET_HIGHLIGHT_CLASS);
}

export function FilesBreadcrumb({
  rootLabel,
  path,
  onNavigate,
  canDrop = false,
  onDropOsFiles,
  onInternalDrop,
  hideRoot = false,
}: {
  /** Name des Bereichs -- die Wurzel traegt keinen eigenen Ordnernamen. */
  rootLabel: string;
  path: string;
  onNavigate: (path: string) => void;
  canDrop?: boolean;
  onDropOsFiles?: (files: File[], targetFolder: string) => void;
  onInternalDrop?: (fromPath: string, targetFolder: string) => void;
  /**
   * Projekt-Explorer: die Wurzel ist der Projektordner, den die Seite schon
   * kennt. Ohne Pfad faellt die Leiste weg; mit Pfad bleibt `rootLabel` der
   * Rueckweg (ohne Projektnamen).
   */
  hideRoot?: boolean;
}) {
  const segments = path === "" ? [] : path.split("/");
  const [dropHighlight, setDropHighlightState] = useState<string | null>(null);
  const dropDepthRef = useRef(0);
  const dropTargetRef = useRef<string | null>(null);

  const clearDropHighlight = () => {
    dropDepthRef.current = 0;
    dropTargetRef.current = null;
    setDropHighlightState(null);
  };

  const setDropHighlight = (target: string) => {
    dropTargetRef.current = target;
    setDropHighlightState(target);
  };

  const highlight: DropHighlightState = {
    dropHighlight,
    dropDepthRef,
    dropTargetRef,
    clearDropHighlight,
    setDropHighlight,
  };

  const rootDrop = breadcrumbDropHandlers("", canDrop, highlight, onDropOsFiles, onInternalDrop);

  if (hideRoot && segments.length === 0) return null;

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          {segments.length === 0 ? (
            <BreadcrumbPage>{rootLabel}</BreadcrumbPage>
          ) : (
            <button
              type="button"
              className={dropTargetButtonClass(dropHighlight === "")}
              data-files-drop-target={dropHighlight === "" ? "true" : undefined}
              onClick={() => onNavigate("")}
              {...rootDrop}
            >
              {rootLabel}
            </button>
          )}
        </BreadcrumbItem>
        {segments.map((segment, index) => {
          const target = segments.slice(0, index + 1).join("/");
          const segmentDrop = breadcrumbDropHandlers(
            target,
            canDrop,
            highlight,
            onDropOsFiles,
            onInternalDrop,
          );
          const isCurrent = index === segments.length - 1;
          return (
            <Fragment key={target}>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {isCurrent ? (
                  <BreadcrumbPage>{segment}</BreadcrumbPage>
                ) : (
                  <button
                    type="button"
                    className={dropTargetButtonClass(dropHighlight === target)}
                    data-files-drop-target={dropHighlight === target ? "true" : undefined}
                    onClick={() => onNavigate(target)}
                    {...segmentDrop}
                  >
                    {segment}
                  </button>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
