import { describe, expect, it, vi } from "vitest";
import {
  formatNotesDate,
  omitHiddenSlashMenuItems,
  rewireSlashNewDocToUpload,
  translateSlashLabel,
  translateSlashMenuTree,
  type SlashMenuEntry,
} from "@/lib/notes/blocksuite-ui-i18n";

const de: Record<string, string> = {
  "notes.editor.slash.heading1": "Überschrift 1",
  "notes.editor.slash.groupBasic": "Basis",
  "notes.editor.slash.descH1": "Überschrift in der größten Schrift.",
  "notes.editor.slash.framePrefix": "Rahmen: ",
  "notes.editor.chrome.placeholder": "Tippen Sie „/“, um Befehle zu öffnen",
  "notes.editor.chrome.newRecord": "Neuer Eintrag",
  "notes.editor.chrome.properties": "Eigenschaften",
};

function t(key: string): string {
  return de[key] ?? key;
}

describe("translateSlashLabel", () => {
  it("übersetzt bekannte Slash-Namen", () => {
    expect(translateSlashLabel("Heading 1", t)).toBe("Überschrift 1");
    expect(translateSlashLabel("Basic", t)).toBe("Basis");
  });

  it("lässt unbekannte Texte unverändert", () => {
    expect(translateSlashLabel("Not a slash item", t)).toBe("Not a slash item");
  });

  it("übersetzt nur das Präfix dynamischer Rahmen-Einträge", () => {
    expect(translateSlashLabel("Frame: Kickoff", t)).toBe("Rahmen: Kickoff");
  });

  it("übersetzt Platzhalter und Tabellen-Chrome", () => {
    expect(translateSlashLabel("Type '/' for commands", t)).toBe(
      "Tippen Sie „/“, um Befehle zu öffnen",
    );
    expect(translateSlashLabel("New Record", t)).toBe("Neuer Eintrag");
    expect(translateSlashLabel("Properties", t)).toBe("Eigenschaften");
  });
});

describe("formatNotesDate", () => {
  it("formatiert deutsch-europäisch", () => {
    const date = new Date(2026, 7, 22);
    expect(formatNotesDate(date, "de-AT")).toMatch(/22\.08\.2026/);
  });

  it("formatiert englisch je nach Locale", () => {
    const date = new Date(2026, 7, 22);
    expect(formatNotesDate(date, "en-GB")).toMatch(/22\/08\/2026|22\.08\.2026/);
  });
});

describe("translateSlashMenuTree", () => {
  it("übersetzt Gruppen, Namen und Beschreibungen und behält Englisch im Alias", () => {
    const items: SlashMenuEntry[] = [
      { groupName: "Basic" },
      {
        name: "Heading 1",
        description: "Headings in the largest font.",
        alias: ["h1"],
      },
    ];

    const localized = translateSlashMenuTree(items, t);
    expect(localized[0]).toMatchObject({ groupName: "Basis" });
    expect(localized[1]).toMatchObject({
      name: "Überschrift 1",
      description: "Überschrift in der größten Schrift.",
      alias: ["h1", "Heading 1"],
    });
  });

  it("übersetzt die Rückgabe von Generator-Einträgen", () => {
    const items: SlashMenuEntry[] = [
      () => [{ name: "Heading 1" }, { name: "Frame: Plan" }],
    ];

    const localized = translateSlashMenuTree(items, t);
    expect(typeof localized[0]).toBe("function");
    const generated = (localized[0] as (ctx: unknown) => SlashMenuEntry[])({});
    expect(generated).toEqual([
      { name: "Überschrift 1", alias: ["Heading 1"] },
      { name: "Rahmen: Plan", alias: ["Frame: Plan"] },
    ]);
  });
});

describe("omitHiddenSlashMenuItems", () => {
  it("entfernt Nach-oben/unten, Kopieren, Duplizieren, Löschen und die leere Aktionsgruppe", () => {
    const items: SlashMenuEntry[] = [
      { groupName: "Basic" },
      { name: "Heading 1" },
      { groupName: "Actions" },
      { name: "Move Up", description: "Shift this line up." },
      { name: "Move Down" },
      { name: "Copy" },
      { name: "Duplicate" },
      { name: "Delete" },
      { groupName: "Date" },
      { name: "Today" },
    ];

    expect(omitHiddenSlashMenuItems(items)).toEqual([
      { groupName: "Basic" },
      { name: "Heading 1" },
      { groupName: "Date" },
      { name: "Today" },
    ]);
  });

  it("filtert die gleichen Einträge aus Generatoren und Untermenüs", () => {
    const items: SlashMenuEntry[] = [
      () => [{ name: "Copy" }, { name: "Heading 1" }],
      { name: "Other Headings", subMenu: [{ name: "Delete" }, { name: "Heading 4" }] },
    ];

    const omitted = omitHiddenSlashMenuItems(items);
    const generated = (omitted[0] as (ctx: unknown) => SlashMenuEntry[])({});
    expect(generated).toEqual([{ name: "Heading 1" }]);
    expect(omitted[1]).toEqual({
      name: "Other Headings",
      subMenu: [{ name: "Heading 4" }],
    });
  });
});

describe("rewireSlashNewDocToUpload", () => {
  it("legt Neues Dokument auf denselben Datei-Upload wie Anhang", () => {
    const upload = vi.fn();
    const createDoc = vi.fn();
    const items: SlashMenuEntry[] = [
      {
        name: "New Doc",
        action: createDoc,
        description: "Start a new document.",
      },
      {
        name: "Attachment",
        action: upload,
        description: "Attach a file to document.",
      },
    ];

    const rewired = rewireSlashNewDocToUpload(items);
    const newDoc = rewired[0] as {
      action: (ctx: unknown) => unknown;
      description?: string;
    };
    newDoc.action({});

    expect(upload).toHaveBeenCalledTimes(1);
    expect(createDoc).not.toHaveBeenCalled();
    expect(newDoc.description).toBe("Attach a file to document.");
  });

  it("lässt Neues Dokument unverändert, wenn kein Anhang existiert", () => {
    const createDoc = vi.fn();
    const items: SlashMenuEntry[] = [{ name: "New Doc", action: createDoc }];

    const rewired = rewireSlashNewDocToUpload(items);
    (rewired[0] as { action: (ctx: unknown) => unknown }).action({});

    expect(createDoc).toHaveBeenCalledTimes(1);
  });
});
