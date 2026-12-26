import { describe, expect, it } from "vitest";
import {
  GENOFFICE_CHANNEL,
  genofficeAppForKind,
  genofficeAppUrl,
  genofficeLanguage,
  genofficeNeedsServer,
  genofficeSupport,
  genofficeVirtualPath,
  isGenOfficeMessage,
} from "../genoffice";

describe("GenOffice-Zuordnung", () => {
  it("führt jede Dateiart zum passenden Editor", () => {
    expect(genofficeAppForKind("docx")).toBe("docs");
    expect(genofficeAppForKind("doc")).toBe("docs");
    expect(genofficeAppForKind("xlsx")).toBe("sheets");
    expect(genofficeAppForKind("pptx")).toBe("slides");
    expect(genofficeAppForKind("pdf")).toBe("pdf");
    expect(genofficeAppForKind("markdown")).toBe("markdown");
  });

  it("lässt Arten ohne GenOffice-Editor offen", () => {
    expect(genofficeAppForKind("image")).toBeNull();
    expect(genofficeAppForKind("unknown")).toBeNull();
  });
});

describe("GenOffice-Fähigkeiten", () => {
  it("gibt Editoren frei, die zurückschreiben können", () => {
    expect(genofficeSupport("docs")).toBe("edit");
    expect(genofficeSupport("markdown")).toBe("edit");
    // Tabellen und Folien tragen über ihren serverseitigen Teil
    // (siehe genofficeNeedsServer).
    expect(genofficeSupport("sheets")).toBe("edit");
    expect(genofficeSupport("slides")).toBe("edit");
  });

  it("hält PDF beim Ansehen, weil der Hauptprozess die Datei zusammensetzt", () => {
    expect(genofficeSupport("pdf")).toBe("view");
  });

  it("verlangt den Serverteil für Tabellen und Folien", () => {
    // Ohne diesen Teil öffnen beide Apps keine Datei: die Tabellen brauchen die
    // plattformabhängige Rust-Binärdatei, die Folien das Bündel des
    // Hauptprozesses.
    expect(genofficeNeedsServer("sheets")).toBe(true);
    expect(genofficeNeedsServer("slides")).toBe(true);
    expect(genofficeNeedsServer("docs")).toBe(false);
    expect(genofficeNeedsServer("pdf")).toBe(false);
  });
});

describe("GenOffice-Sprache", () => {
  it("übernimmt Sprachen, die GenOffice kennt", () => {
    expect(genofficeLanguage("de")).toBe("de");
    expect(genofficeLanguage("de-DE")).toBe("de");
    expect(genofficeLanguage("ru")).toBe("ru");
  });

  it("weicht bei unbekannten Sprachen auf Englisch aus", () => {
    expect(genofficeLanguage("nl")).toBe("en");
    expect(genofficeLanguage("pl")).toBe("en");
    expect(genofficeLanguage("it")).toBe("en");
  });
});

describe("GenOffice-Brücke", () => {
  it("bildet Dateinamen auf einen stabilen virtuellen Pfad ab", () => {
    expect(genofficeVirtualPath("Angebot.docx")).toBe("/easyerp/Angebot.docx");
  });

  it("lädt jeden Editor unter eigener Adresse gleicher Herkunft", () => {
    expect(genofficeAppUrl("docs")).toBe("/genoffice/docs/index.html");
  });

  it("nimmt nur Nachrichten des eigenen Kanals an", () => {
    expect(isGenOfficeMessage({ channel: GENOFFICE_CHANNEL, kind: "ready" })).toBe(true);
    expect(isGenOfficeMessage({ channel: "sonstwas", kind: "ready" })).toBe(false);
    expect(isGenOfficeMessage({ channel: GENOFFICE_CHANNEL })).toBe(false);
    expect(isGenOfficeMessage(null)).toBe(false);
  });
});
