import { describe, expect, it } from "vitest";

import deMessages from "@/i18n/messages/de";
import enMessages from "@/i18n/messages/en";
import esMessages from "@/i18n/messages/es";
import frMessages from "@/i18n/messages/fr";
import itMessages from "@/i18n/messages/it";
import nlMessages from "@/i18n/messages/nl";
import plMessages from "@/i18n/messages/pl";
import ruMessages from "@/i18n/messages/ru";
import { createTranslator, type Messages } from "@/i18n/server";

const LOCALES: ReadonlyArray<readonly [string, Messages]> = [
  ["de", deMessages as Messages],
  ["en", enMessages as Messages],
  ["es", esMessages as Messages],
  ["fr", frMessages as Messages],
  ["it", itMessages as Messages],
  ["nl", nlMessages as Messages],
  ["pl", plMessages as Messages],
  ["ru", ruMessages as Messages],
];

const ENTRY_KEYS = {
  notes: ["nav.notes", "nav.notesHub", "notes.title"] as const,
  collections: ["nav.collections", "nav.collectionsHub", "collections.title"] as const,
  files: ["nav.files", "nav.filesHub", "files.title"] as const,
  office: ["nav.office", "nav.officeHub", "office.title"] as const,
};

const EXPECTED = {
  de: {
    tasks: "Aufgaben",
    notes: "Notizbuch",
    collections: "Sammlungen",
    files: "Dateiablage",
    office: "Text & Tabellen",
  },
  en: {
    tasks: "Tasks",
    notes: "Notebook",
    collections: "Collections",
    files: "File storage",
    office: "Text & tables",
  },
  fr: {
    notes: "Carnet",
    collections: "Collections",
    files: "Fichiers",
    office: "Texte & tableaux",
  },
  es: {
    notes: "Bloc de notas",
    collections: "Colecciones",
    files: "Archivos",
    office: "Texto y tablas",
  },
  it: {
    notes: "Taccuino",
    collections: "Raccolte",
    files: "File",
    office: "Testo e tabelle",
  },
  nl: {
    notes: "Notitieboek",
    collections: "Verzamelingen",
    files: "Bestanden",
    office: "Tekst & tabellen",
  },
  pl: {
    notes: "Notatnik",
    collections: "Kolekcje",
    files: "Pliki",
    office: "Tekst i tabele",
  },
  ru: {
    notes: "Блокнот",
    collections: "Коллекции",
    files: "Файлы",
    office: "Текст и таблицы",
  },
} as const;

describe("Dashboard-Einstiegslabel", () => {
  it("de und en tragen den freigegebenen Wortlaut", () => {
    const de = createTranslator(deMessages as Messages);
    const en = createTranslator(enMessages as Messages);
    expect(de("nav.tasks")).toBe(EXPECTED.de.tasks);
    expect(de("dashboard.tasks.pageTitle")).toBe(EXPECTED.de.tasks);
    expect(en("nav.tasks")).toBe(EXPECTED.en.tasks);
    expect(en("dashboard.tasks.pageTitle")).toBe(EXPECTED.en.tasks);
    for (const key of ENTRY_KEYS.notes) expect(de(key)).toBe(EXPECTED.de.notes);
    for (const key of ENTRY_KEYS.collections) expect(de(key)).toBe(EXPECTED.de.collections);
    for (const key of ENTRY_KEYS.files) expect(de(key)).toBe(EXPECTED.de.files);
    for (const key of ENTRY_KEYS.office) expect(de(key)).toBe(EXPECTED.de.office);
    for (const key of ENTRY_KEYS.notes) expect(en(key)).toBe(EXPECTED.en.notes);
    for (const key of ENTRY_KEYS.collections) expect(en(key)).toBe(EXPECTED.en.collections);
    for (const key of ENTRY_KEYS.files) expect(en(key)).toBe(EXPECTED.en.files);
    for (const key of ENTRY_KEYS.office) expect(en(key)).toBe(EXPECTED.en.office);
  });

  it("in jeder Sprache sind nav, Hub und title derselben Fläche identisch", () => {
    for (const [locale, messages] of LOCALES) {
      const t = createTranslator(messages);
      const expected = EXPECTED[locale as keyof typeof EXPECTED] as {
        notes: string;
        collections: string;
        files: string;
        office: string;
      };
      for (const key of ENTRY_KEYS.notes) expect(t(key), `${locale} ${key}`).toBe(expected.notes);
      for (const key of ENTRY_KEYS.collections)
        expect(t(key), `${locale} ${key}`).toBe(expected.collections);
      for (const key of ENTRY_KEYS.files) expect(t(key), `${locale} ${key}`).toBe(expected.files);
      for (const key of ENTRY_KEYS.office) expect(t(key), `${locale} ${key}`).toBe(expected.office);
      expect(t("nav.office"), locale).not.toBe("Office");
    }
  });

  it("Innen-Strings und Hover-Bodies bleiben", () => {
    const de = createTranslator(deMessages as Messages);
    expect(de("notes.newNote")).toBe("Neue Notiz");
    expect(de("files.actions.upload")).toBe("Hochladen");
    expect(de("dashboard.tasks.add")).toBe("Aufgabe anlegen");
    expect(de("notes.subtitle")).toBe("Persönliche Notizen und geteiltes Firmenwissen");
    expect(de("collections.subtitle")).toBe(
      "Gemeinsame Arbeitsräume für Notizen, Aufgaben und Dateien",
    );
    expect(de("files.subtitle")).toBe("Persönliche und unternehmensweite Ablage");
    expect(de("office.subtitle")).toBe(
      "Dokumente öffnen wie in Microsoft 365 — Word, Excel, PowerPoint und PDF",
    );
    expect(de("nav.documentsPlatformHub")).toBe("Ablage");
    expect(de("nav.files")).not.toBe("Ablage");
    expect(de("nav.office")).not.toBe("Dokumente");
  });

  it("Hub-Mitglieder- und Unlink-Texte liegen unter collections, nicht unter Projekt-Tabs", () => {
    const collectionKeys = [
      "collections.everyoneCanRead",
      "collections.addEveryone",
      "collections.addMember",
      "collections.unlink",
      "collections.removeMember",
      "collections.emptyMembers",
      "collections.archivedBadge",
      "collections.projectCount",
      "collections.memberTypes.everyone",
      "collections.memberPermission.read",
    ] as const;
    for (const [locale, messages] of LOCALES) {
      const t = createTranslator(messages);
      for (const key of collectionKeys) {
        expect(t(key), `${locale} ${key}`).not.toBe(key);
      }
      expect(t("projects.detail.tabs.plan"), locale).not.toBe("projects.detail.tabs.plan");
      expect(t("projects.detail.tabs.everyoneCanRead"), locale).toBe(
        "projects.detail.tabs.everyoneCanRead",
      );
    }
  });
});
