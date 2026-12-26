import { describe, expect, it } from "vitest";

import {
  FilesPathError,
  joinRelativePath,
  normalizeRelativePath,
  parentPathOf,
  webdavUrl,
} from "../ocis-paths";

describe("normalizeRelativePath", () => {
  it("lässt einen einfachen Pfad unverändert", () => {
    expect(normalizeRelativePath("Projekte/2026/Angebot.pdf")).toBe("Projekte/2026/Angebot.pdf");
  });

  it("macht aus dem Wurzelpfad die leere Zeichenkette", () => {
    expect(normalizeRelativePath("/")).toBe("");
    expect(normalizeRelativePath("")).toBe("");
  });

  it("entfernt einen führenden Schrägstrich", () => {
    expect(normalizeRelativePath("/Projekte")).toBe("Projekte");
  });

  it.each(["../geheim", "Projekte/../../etc", "..", "Projekte/.."])(
    "weist den Ausbruchsversuch %s ab",
    (bad) => {
      expect(() => normalizeRelativePath(bad)).toThrow(FilesPathError);
    },
  );

  it("weist Backslash und NUL ab", () => {
    expect(() => normalizeRelativePath("Projekte\\geheim")).toThrow(FilesPathError);
    expect(() => normalizeRelativePath("Projekte/\0")).toThrow(FilesPathError);
  });

  it("weist doppelte Schrägstriche ab", () => {
    expect(() => normalizeRelativePath("Projekte//Angebot")).toThrow(FilesPathError);
  });

  it("nennt einen stabilen Code", () => {
    expect(() => normalizeRelativePath("..")).toThrow(
      expect.objectContaining({ code: "invalid_path" }),
    );
  });

  it.each([".", "./Projekte", "Projekte/.", "Projekte/./Angebot", "%2e", "%2e/Projekte"])(
    "weist das Einzelpunkt-Segment %s ab",
    (bad) => {
      expect(() => normalizeRelativePath(bad)).toThrow(FilesPathError);
    },
  );

  it.each([
    "%2e%2e/geheim",
    "%2E%2E/geheim",
    "Projekte/%2e%2e",
    "..%2fgeheim",
    "..%2Fgeheim",
    "%2e%2e%2fgeheim",
    ".%2e/geheim",
    "%2e./geheim",
    "%252e%252e/geheim",
    "%25252e%25252e/geheim",
    "%252e%252e%252fgeheim",
  ])("weist den kodierten Ausbruchsversuch %s ab", (bad) => {
    expect(() => normalizeRelativePath(bad)).toThrow(
      expect.objectContaining({ code: "invalid_path" }),
    );
  });

  it.each([
    "Projekte%5cgeheim",
    "Projekte%5Cgeheim",
    "Projekte/%00",
    "Projekte%00",
    "%2fetc/passwd",
    "Projekte%2f%2fAngebot",
    "Projekte%2f",
  ])("weist den kodierten Trenner in %s ab", (bad) => {
    expect(() => normalizeRelativePath(bad)).toThrow(FilesPathError);
  });

  it.each([
    ["zwei führende Schrägstriche", "//evil.example/geheim"],
    ["ein Schema", "https://evil.example/geheim"],
    ["ein Schema ohne Wirt", "file:///etc/passwd"],
    ["einen UNC-Pfad", "\\\\server\\share"],
    ["einen gemischten Trenner", "/\\evil.example/geheim"],
    ["nur Schrägstriche", "///"],
    ["einen abschließenden Schrägstrich", "Projekte/"],
  ])("weist %s ab", (_beschreibung, bad) => {
    expect(() => normalizeRelativePath(bad)).toThrow(FilesPathError);
  });

  it("lässt einen einzelnen führenden Schrägstrich nicht als absoluten Pfad durch", () => {
    // Ein einzelner führender Schrägstrich wird entschärft statt abgewiesen: das
    // Ergebnis ist relativ zum Space und kann ihn nicht verlassen.
    expect(normalizeRelativePath("/etc/passwd")).toBe("etc/passwd");
  });

  it("dekodiert die Eingabe nicht, sondern gibt sie unverändert zurück", () => {
    // Das ist die tragende Zusage an die drei aufbauenden Module: der Rückgabewert
    // ist der Eingabename, nicht seine Dekodierung. Sonst zeigte die gebaute
    // Adresse auf eine andere Datei als die gemeinte.
    expect(normalizeRelativePath("Mein%20Ordner/Datei%2Bneu.pdf")).toBe(
      "Mein%20Ordner/Datei%2Bneu.pdf",
    );
  });

  it.each(["...", "....", "..Entwurf", "Entwurf..", "a..b", ". ", " .."])(
    "lässt den unverfänglichen Namen %s durch",
    (harmless) => {
      expect(normalizeRelativePath(harmless)).toBe(harmless);
    },
  );

  it("lässt Unicode-Varianten von Punkt und Schrägstrich als Namen durch, ohne sie zu falten", () => {
    // U+FF0E und U+FF0F falten unter NFKC auf "." und "/". Wir normalisieren
    // Unicode nicht -- sonst würde aus einem gültigen Namen ein Trenner.
    expect(normalizeRelativePath("\uFF0E\uFF0E/geheim")).toBe("\uFF0E\uFF0E/geheim");
    expect(normalizeRelativePath("a\uFF0Fb")).toBe("a\uFF0Fb");
  });

  it.each([
    "Meine Akten/Rechnung #3.pdf",
    "Übergabe Größe & Maß.pdf",
    "Rabatt 50%.pdf",
    "Frage? Antwort!.txt",
    "Version+neu.pdf",
    'Zitat "wichtig".txt',
    "12:30 Protokoll.md",
    "Bericht 📄.pdf",
    "Angebot $100 & mehr!.pdf",
  ])("lässt den Alltagsnamen %s unverändert durch", (name) => {
    expect(normalizeRelativePath(name)).toBe(name);
  });

  it("ist stabil bei mehrfacher Anwendung", () => {
    const once = normalizeRelativePath("/Projekte/Rabatt 50%.pdf");
    expect(normalizeRelativePath(once)).toBe(once);
  });
});

describe("webdavUrl", () => {
  const drive = "storage-users-1$4c510ada-c86b-4815-8820-42cdf82c3d51";
  const encodedDrive = "storage-users-1%244c510ada-c86b-4815-8820-42cdf82c3d51";

  it("kodiert Dollar in der Space-Kennung", () => {
    expect(webdavUrl("https://files.example", drive, "")).toBe(
      "https://files.example/dav/spaces/storage-users-1%244c510ada-c86b-4815-8820-42cdf82c3d51/",
    );
  });

  it("kodiert Ausrufezeichen in Element-Kennungen", () => {
    expect(webdavUrl("https://files.example", `${drive}!abc`, "")).toContain("%21abc");
  });

  it("kodiert jedes Pfadsegment einzeln, aber nicht die Trenner", () => {
    expect(webdavUrl("https://files.example", drive, "Meine Akten/Rechnung #3.pdf")).toBe(
      "https://files.example/dav/spaces/storage-users-1%244c510ada-c86b-4815-8820-42cdf82c3d51/Meine%20Akten/Rechnung%20%233.pdf",
    );
  });

  it("verträgt einen abschließenden Schrägstrich in der Basis-URL", () => {
    expect(webdavUrl("https://files.example/", drive, "a")).toContain(
      "https://files.example/dav/spaces/",
    );
  });

  it("kodiert Dollar und Ausrufezeichen auch in Dateinamen", () => {
    expect(webdavUrl("https://files.example", drive, "Angebot $100!.pdf")).toContain(
      "/Angebot%20%24100%21.pdf",
    );
  });

  it.each([
    ["Leerzeichen", "Meine Akten", "Meine%20Akten"],
    ["Umlaut", "Größe.pdf", "Gr%C3%B6%C3%9Fe.pdf"],
    ["Kaufmanns-Und", "A & B.pdf", "A%20%26%20B.pdf"],
    ["Rautezeichen", "Nr #3.pdf", "Nr%20%233.pdf"],
    ["Fragezeichen", "Warum?.txt", "Warum%3F.txt"],
    ["Prozentzeichen", "Rabatt 50%.pdf", "Rabatt%2050%25.pdf"],
    ["Pluszeichen", "Version+neu.pdf", "Version%2Bneu.pdf"],
    ["Anführungszeichen", 'Zitat "x".txt', "Zitat%20%22x%22.txt"],
    ["Doppelpunkt", "12:30.md", "12%3A30.md"],
    ["Emoji", "Bericht 📄.pdf", "Bericht%20%F0%9F%93%84.pdf"],
    ["Apostroph", "Peter's Akte.pdf", "Peter%27s%20Akte.pdf"],
    ["Klammern", "Kopie (2).pdf", "Kopie%20%282%29.pdf"],
    ["Stern", "Notiz*.txt", "Notiz%2A.txt"],
    ["Tilde", "Entwurf~1.doc", "Entwurf~1.doc"],
  ])("kodiert %s im Namen", (_beschreibung, name, expected) => {
    expect(webdavUrl("https://files.example", drive, name)).toBe(
      `https://files.example/dav/spaces/${encodedDrive}/${expected}`,
    );
  });

  it("kodiert Zeilenumbrüche, statt sie in die Anfragezeile zu lassen", () => {
    const url = webdavUrl("https://files.example", drive, "a\r\nb");
    expect(url).toContain("a%0D%0Ab");
    expect(url).not.toMatch(/[\r\n]/u);
  });

  it("erzeugt eine Adresse, die das URL-Parsen unverändert übersteht", () => {
    // fetch parst die Adresse nach WHATWG neu. Ein rohes '#' oder '?' würde dort
    // zu Fragment beziehungsweise Abfrage und die Adresse auf eine andere Datei
    // zeigen lassen; prozentkodierte Punkt-Segmente würde es sogar auflösen.
    const url = new URL(webdavUrl("https://files.example", drive, "Ordner/Nr #3? 50%.pdf"));
    expect(url.pathname).toBe(
      `/dav/spaces/${encodedDrive}/Ordner/Nr%20%233%3F%2050%25.pdf`,
    );
    expect(url.search).toBe("");
    expect(url.hash).toBe("");
  });

  it.each(["../geheim", "..", "Projekte/../..", "%2e%2e/geheim", "a\\b", "//evil.example"])(
    "baut für %s gar keine Adresse",
    (bad) => {
      expect(() => webdavUrl("https://files.example", drive, bad)).toThrow(FilesPathError);
    },
  );

  it("hält eine bösartige Space-Kennung in einem einzigen Pfadsegment", () => {
    const url = new URL(webdavUrl("https://files.example", "../../evil", ""));
    expect(url.pathname).toBe("/dav/spaces/..%2F..%2Fevil/");
  });

  it("hält auch eine kodiert-bösartige Space-Kennung im Segment", () => {
    const url = new URL(webdavUrl("https://files.example", "%2e%2e/evil", ""));
    expect(url.pathname).toBe("/dav/spaces/%252e%252e%2Fevil/");
  });

  it("zeigt bei leerem Pfad auf die Wurzel des Space", () => {
    expect(webdavUrl("https://files.example", drive, "")).toBe(
      `https://files.example/dav/spaces/${encodedDrive}/`,
    );
    expect(webdavUrl("https://files.example", drive, "/")).toBe(
      `https://files.example/dav/spaces/${encodedDrive}/`,
    );
  });

  it("entfernt mehrere abschließende Schrägstriche der Basis-URL", () => {
    expect(webdavUrl("https://files.example///", drive, "a")).toBe(
      `https://files.example/dav/spaces/${encodedDrive}/a`,
    );
  });

  it("verträgt eine Basis-URL mit Pfadanteil", () => {
    expect(webdavUrl("https://erp.example/ocis", drive, "a")).toBe(
      `https://erp.example/ocis/dav/spaces/${encodedDrive}/a`,
    );
  });
});

describe("parentPathOf und joinRelativePath", () => {
  it("liefert den übergeordneten Ordner", () => {
    expect(parentPathOf("a/b/c.txt")).toBe("a/b");
    expect(parentPathOf("a.txt")).toBe("");
    expect(parentPathOf("")).toBe("");
  });

  it("hängt einen Namen an", () => {
    expect(joinRelativePath("a/b", "c.txt")).toBe("a/b/c.txt");
    expect(joinRelativePath("", "c.txt")).toBe("c.txt");
  });

  it("weist Namen mit Schrägstrich ab", () => {
    expect(() => joinRelativePath("a", "b/c")).toThrow(FilesPathError);
  });

  it("liefert den übergeordneten Ordner auch bei kodierten Namen", () => {
    expect(parentPathOf("Mein%20Ordner/Datei.pdf")).toBe("Mein%20Ordner");
    expect(parentPathOf("a/b/c/d.txt")).toBe("a/b/c");
  });

  it.each(["../a", "a/../b", "a/", "a//b", "a\\b", "%2e%2e/a"])(
    "prüft in parentPathOf auch %s",
    (bad) => {
      expect(() => parentPathOf(bad)).toThrow(FilesPathError);
    },
  );

  it.each([
    ["einen leeren Namen", "a", ""],
    ["einen leeren Namen auf der Wurzel", "", ""],
    ["einen Punkt", "a", "."],
    ["zwei Punkte", "a", ".."],
    ["kodierte zwei Punkte", "a", "%2e%2e"],
    ["einen kodierten Schrägstrich", "a", "b%2Fc"],
    ["einen Backslash", "a", "b\\c"],
    ["ein NUL-Zeichen", "a", "b\0c"],
  ])("weist %s als Namen ab", (_beschreibung, parent, name) => {
    expect(() => joinRelativePath(parent, name)).toThrow(FilesPathError);
  });

  it.each(["..", "../a", "a/..", "a//b", "a\\b", "%2e%2e"])(
    "weist den ungültigen übergeordneten Ordner %s ab",
    (parent) => {
      expect(() => joinRelativePath(parent, "c.txt")).toThrow(FilesPathError);
    },
  );

  it("hängt einen Alltagsnamen unkodiert an", () => {
    expect(joinRelativePath("Projekte/2026", "Rabatt 50% & mehr.pdf")).toBe(
      "Projekte/2026/Rabatt 50% & mehr.pdf",
    );
  });

  it("führt Anhängen und übergeordneten Ordner verlustfrei zusammen", () => {
    const joined = joinRelativePath("Projekte/2026", "Angebot #3.pdf");
    expect(parentPathOf(joined)).toBe("Projekte/2026");
  });
});
