import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const hubSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../WorkCollectionHub.tsx"),
  "utf8",
);

describe("WorkCollectionHub layout", () => {
  it("setzt den Shell-Titel auf Sammlungen statt Aufgaben", () => {
    expect(hubSource).toMatch(/ShellPageTitle/);
    expect(hubSource).toMatch(/t\("collections\.title"\)/);
  });

  it("zeigt Notizen, Dateien und Projekte dreispaltig", () => {
    expect(hubSource).toMatch(/grid-cols-3/);
    expect(hubSource).toMatch(/collections\.hub\.notes/);
    expect(hubSource).toMatch(/collections\.hub\.files/);
    expect(hubSource).toMatch(/collections\.hub\.projects/);
  });

  it("bietet unter den drei Karten Mail- und Kalenderverknüpfungen", () => {
    expect(hubSource).toMatch(/collections\.hub\.mail/);
    expect(hubSource).toMatch(/collections\.hub\.calendar/);
  });

  it("zeigt Verknüpfen oben rechts in den Abschnitten, auch wenn Einträge da sind", () => {
    expect(hubSource).toMatch(/justify-between/);
    expect(hubSource).toMatch(/CollectionProjectPicker/);
    expect(hubSource).toMatch(/CollectionLinkPicker/);
    expect(hubSource).not.toMatch(/triggerLabel=\{t\("common\.add"\)\}/);
  });
});
