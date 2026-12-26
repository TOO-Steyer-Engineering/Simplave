/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  FILES_ENTRY_DRAG_MIME,
  serializeFilesEntryDrag,
} from "@/lib/files/files-entry-drag";

import { FilesBreadcrumb } from "../FilesBreadcrumb";

function osDropData(files: File[] = []) {
  return {
    dataTransfer: {
      files,
      types: ["Files"],
      items: files.map((file) => ({
        kind: "file",
        type: file.type,
        getAsFile: () => file,
      })),
      getData: () => "",
    },
  };
}

function internalDropData(path: string, isFolder = false) {
  const payload = serializeFilesEntryDrag({ path, isFolder });
  return {
    dataTransfer: {
      files: [],
      types: [FILES_ENTRY_DRAG_MIME],
      items: [],
      getData: (type: string) => (type === FILES_ENTRY_DRAG_MIME ? payload : ""),
    },
  };
}

function renderBreadcrumb(
  path: string,
  {
    canDrop = true,
    onDropOsFiles = vi.fn(),
    onInternalDrop = vi.fn(),
    onNavigate = vi.fn(),
  }: {
    canDrop?: boolean;
    onDropOsFiles?: (files: File[], targetFolder: string) => void;
    onInternalDrop?: (fromPath: string, targetFolder: string) => void;
    onNavigate?: (path: string) => void;
  } = {},
) {
  render(
    <FilesBreadcrumb
      rootLabel="Dateien"
      path={path}
      onNavigate={onNavigate}
      canDrop={canDrop}
      onDropOsFiles={onDropOsFiles}
      onInternalDrop={onInternalDrop}
    />,
  );
  return { onDropOsFiles, onInternalDrop, onNavigate };
}

describe("FilesBreadcrumb drop targets", () => {
  it("nimmt OS-Drop auf dem Wurzel-Button entgegen", () => {
    const onDropOsFiles = vi.fn();
    renderBreadcrumb("Mail/Inbox", { onDropOsFiles });
    const file = new File([new Uint8Array([1])], "x.txt");
    fireEvent.drop(screen.getByRole("button", { name: "Dateien" }), osDropData([file]));
    expect(onDropOsFiles).toHaveBeenCalledWith([file], "");
  });

  it("nimmt internen Drop auf dem Wurzel-Button entgegen", () => {
    const onInternalDrop = vi.fn();
    renderBreadcrumb("Mail/Inbox", { onInternalDrop });
    fireEvent.drop(
      screen.getByRole("button", { name: "Dateien" }),
      internalDropData("Mail/plan.pdf"),
    );
    expect(onInternalDrop).toHaveBeenCalledWith("Mail/plan.pdf", "");
  });

  it("nimmt internen Drop auf einem Ahnen-Segment entgegen", () => {
    const onInternalDrop = vi.fn();
    renderBreadcrumb("Mail/Inbox", { onInternalDrop });
    fireEvent.drop(screen.getByRole("button", { name: "Mail" }), internalDropData("plan.pdf"));
    expect(onInternalDrop).toHaveBeenCalledWith("plan.pdf", "Mail");
  });

  it("lehnt internen Drop auf dem aktuellen Segment ab", () => {
    const onInternalDrop = vi.fn();
    renderBreadcrumb("Mail/Inbox", { onInternalDrop });
    fireEvent.drop(screen.getByText("Inbox"), internalDropData("plan.pdf"));
    expect(onInternalDrop).not.toHaveBeenCalled();
  });

  it("lehnt ungültige interne Moves ab", () => {
    const onInternalDrop = vi.fn();
    renderBreadcrumb("Mail/Inbox", { onInternalDrop });
    fireEvent.drop(
      screen.getByRole("button", { name: "Mail" }),
      internalDropData("Mail", true),
    );
    expect(onInternalDrop).not.toHaveBeenCalled();
  });

  it("stoppt die Ereignis-Propagation beim Drop", () => {
    const onDropOsFiles = vi.fn();
    const parentDrop = vi.fn();
    render(
      <div onDrop={parentDrop}>
        <FilesBreadcrumb
          rootLabel="Dateien"
          path="Mail"
          onNavigate={vi.fn()}
          canDrop
          onDropOsFiles={onDropOsFiles}
        />
      </div>,
    );
    const file = new File([new Uint8Array([1])], "x.txt");
    fireEvent.drop(screen.getByRole("button", { name: "Dateien" }), osDropData([file]));
    expect(onDropOsFiles).toHaveBeenCalled();
    expect(parentDrop).not.toHaveBeenCalled();
  });

  it("akzeptiert keine Drops ohne canDrop", () => {
    const onDropOsFiles = vi.fn();
    const onInternalDrop = vi.fn();
    renderBreadcrumb("Mail", { canDrop: false, onDropOsFiles, onInternalDrop });
    const file = new File([new Uint8Array([1])], "x.txt");
    fireEvent.drop(screen.getByRole("button", { name: "Dateien" }), osDropData([file]));
    fireEvent.drop(
      screen.getByRole("button", { name: "Dateien" }),
      internalDropData("plan.pdf"),
    );
    expect(onDropOsFiles).not.toHaveBeenCalled();
    expect(onInternalDrop).not.toHaveBeenCalled();
  });
});

describe("FilesBreadcrumb hideRoot", () => {
  it("blendet die Leiste an der Wurzel aus", () => {
    render(
      <FilesBreadcrumb
        hideRoot
        rootLabel="Dateien"
        path=""
        onNavigate={vi.fn()}
      />,
    );
    expect(screen.queryByText("Dateien")).toBeNull();
  });

  it("zeigt ohne Projektnamen den Rueckweg in den Ordner", () => {
    render(
      <FilesBreadcrumb
        hideRoot
        rootLabel="Dateien"
        path="Verträge"
        onNavigate={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Dateien" })).toBeTruthy();
    expect(screen.getByText("Verträge")).toBeTruthy();
  });
});
