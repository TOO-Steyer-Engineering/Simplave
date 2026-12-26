/**
 * BlockSuite 0.19.5 oeffnet Dateien ueber `window.showOpenFilePicker` und
 * danach `FileSystemFileHandle.getFile()`. In eingebetteten Browsern
 * (und sobald ein Host den nativen Dialog ersetzt) liefert der Picker
 * ein Handle ohne Leserecht -- `getFile()` wirft NotAllowedError, Bild
 * und Anhang im Slash-Menue tun nichts.
 *
 * Derselbe Dialog wie die Bueroklammer der Notiz: verstecktes
 * `<input type="file">` plus `click()`. `getFile()` gibt die gewaehlte
 * Datei zurueck, ohne File-System-Access-API.
 */

export type NotesFilePickerHandle = {
  getFile: () => Promise<File>;
};

type FilePickerAccept = {
  types?: Array<{ accept?: Record<string, string[]> }>;
  multiple?: boolean;
};

function acceptFromTypes(types: FilePickerAccept["types"]): string {
  if (!types?.length) return "";
  return types
    .flatMap((type) => Object.keys(type.accept ?? {}))
    .filter(Boolean)
    .join(",");
}

export async function showOpenFilePickerViaInput(
  options: FilePickerAccept = {},
): Promise<NotesFilePickerHandle[]> {
  const files = await new Promise<File[]>((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.className = "easyerp-notes-upload-input";
    input.style.display = "none";
    if (options.multiple) input.multiple = true;
    const accept = acceptFromTypes(options.types);
    if (accept) input.accept = accept;

    const finish = (chosen: File[]) => {
      input.remove();
      resolve(chosen);
    };

    input.addEventListener("change", () => {
      finish(input.files ? Array.from(input.files) : []);
    });
    input.addEventListener("cancel", () => {
      finish([]);
    });

    document.body.append(input);
    input.click();
  });

  if (files.length === 0) {
    throw new DOMException("The user aborted a request.", "AbortError");
  }

  return files.map((file) => ({
    getFile: () => Promise.resolve(file),
  }));
}

type NotesPickerWindow = Window & {
  showOpenFilePicker?: (options?: FilePickerAccept) => Promise<NotesFilePickerHandle[]>;
};

export function installNotesFilePicker(target: NotesPickerWindow = window as NotesPickerWindow): void {
  Object.defineProperty(target, "showOpenFilePicker", {
    configurable: true,
    writable: true,
    value: showOpenFilePickerViaInput,
  });
}
