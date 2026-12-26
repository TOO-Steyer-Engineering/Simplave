/** @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  installNotesFilePicker,
  showOpenFilePickerViaInput,
} from "@/lib/notes/blocksuite-file-picker";

function clickSelects(file: File) {
  HTMLInputElement.prototype.click = function click(this: HTMLInputElement) {
    const list = {
      0: file,
      length: 1,
      item: (index: number) => (index === 0 ? file : null),
      [Symbol.iterator]: function* () {
        yield file;
      },
    };
    Object.defineProperty(this, "files", { configurable: true, value: list });
    this.dispatchEvent(new Event("change"));
  };
}

function clickCancels() {
  HTMLInputElement.prototype.click = function click(this: HTMLInputElement) {
    this.dispatchEvent(new Event("cancel"));
  };
}

const nativeClick = HTMLInputElement.prototype.click;

afterEach(() => {
  HTMLInputElement.prototype.click = nativeClick;
  document.body.replaceChildren();
});

describe("showOpenFilePickerViaInput", () => {
  it("liefert Handles, deren getFile die gewählte Datei zurückgibt", async () => {
    const chosen = new File(["inhalt"], "bericht.pdf", { type: "application/pdf" });
    clickSelects(chosen);

    const handles = await showOpenFilePickerViaInput();
    const file = await handles[0].getFile();

    expect(file.name).toBe("bericht.pdf");
    expect(file.size).toBe(chosen.size);
    expect(document.querySelector("input[type='file']")).toBeNull();
  });

  it("wirft AbortError, wenn der Dialog abgebrochen wird", async () => {
    clickCancels();

    await expect(showOpenFilePickerViaInput()).rejects.toMatchObject({
      name: "AbortError",
    });
  });
});

describe("installNotesFilePicker", () => {
  it("ersetzt einen defekten File-System-Access-Picker, der bei getFile scheitert", async () => {
    const brokenHandle = {
      getFile: () =>
        Promise.reject(
          new DOMException(
            "The request is not allowed by the user agent or the platform in the current context.",
            "NotAllowedError",
          ),
        ),
    };
    const nativePicker = vi.fn(async () => [brokenHandle]);
    Object.defineProperty(window, "showOpenFilePicker", {
      configurable: true,
      writable: true,
      value: nativePicker,
    });

    const chosen = new File(["ok"], "foto.png", { type: "image/png" });
    clickSelects(chosen);

    installNotesFilePicker(window);

    const handles = await window.showOpenFilePicker();
    await expect(handles[0].getFile()).resolves.toMatchObject({ name: "foto.png" });
    expect(nativePicker).not.toHaveBeenCalled();
  });
});
