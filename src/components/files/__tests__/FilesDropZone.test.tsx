/** @vitest-environment jsdom */

import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

import { FilesDropZone } from "../FilesDropZone";

const FILE = new File([new Uint8Array([1, 2, 3])], "Notiz.txt");

function drop(target: Element, file: File) {
  fireEvent.drop(target, {
    dataTransfer: {
      files: [file],
      types: ["Files"],
      items: [{ kind: "file", type: file.type, getAsFile: () => file }],
    },
  });
}

describe("FilesDropZone", () => {
  it("gibt abgelegte Dateien an den Aufrufer", () => {
    const onFiles = vi.fn();
    render(
      <I18nProvider locale="de" messages={de}>
        <FilesDropZone enabled onFiles={onFiles}>
          <div>Inhalt</div>
        </FilesDropZone>
      </I18nProvider>,
    );
    drop(document.querySelector('[data-slot="files-drop-zone"]')!, FILE);
    expect(onFiles).toHaveBeenCalledWith([FILE]);
  });

  it("nimmt Ablegen auf einem Kind entgegen", () => {
    const onFiles = vi.fn();
    render(
      <I18nProvider locale="de" messages={de}>
        <FilesDropZone enabled onFiles={onFiles}>
          <div data-slot="app-table-scroll">Tabelle</div>
        </FilesDropZone>
      </I18nProvider>,
    );
    drop(document.querySelector('[data-slot="app-table-scroll"]')!, FILE);
    expect(onFiles).toHaveBeenCalledWith([FILE]);
  });

  it("nimmt internes Drag nicht als OS-Upload", () => {
    const onFiles = vi.fn();
    render(
      <I18nProvider locale="de" messages={de}>
        <FilesDropZone enabled onFiles={onFiles}>
          <div>Inhalt</div>
        </FilesDropZone>
      </I18nProvider>,
    );
    fireEvent.drop(document.querySelector('[data-slot="files-drop-zone"]')!, {
      dataTransfer: {
        files: [],
        types: ["application/x-easyerp-files-entry"],
        getData: () => JSON.stringify({ path: "a.pdf", isFolder: false }),
      },
    });
    expect(onFiles).not.toHaveBeenCalled();
  });

  it("nimmt ohne enabled nichts an", () => {
    const onFiles = vi.fn();
    render(
      <I18nProvider locale="de" messages={de}>
        <FilesDropZone enabled={false} onFiles={onFiles}>
          <div>Inhalt</div>
        </FilesDropZone>
      </I18nProvider>,
    );
    drop(document.querySelector('[data-slot="files-drop-zone"]')!, FILE);
    expect(onFiles).not.toHaveBeenCalled();
  });
});
