import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const pickerSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../CollectionLinkPicker.tsx"),
  "utf8",
);

describe("CollectionLinkPicker types", () => {
  it("bietet Dateiablage, Text & Tabellen, Mail und Kalender zum Verknüpfen", () => {
    expect(pickerSource).toMatch(/"file"/);
    expect(pickerSource).toMatch(/"project_document"/);
    expect(pickerSource).toMatch(/"mail_message"/);
    expect(pickerSource).toMatch(/"calendar_event"/);
    expect(pickerSource).toMatch(/nav\.files/);
    expect(pickerSource).toMatch(/nav\.office/);
  });

  it("nutzt sm-Trigger im Sammlungs-Kopf", () => {
    expect(pickerSource).toMatch(/triggerSize="sm"/);
  });

  it("kann Projekte über denselben Verknüpfen-Picker anbinden", () => {
    expect(pickerSource).toMatch(/export function CollectionProjectPicker/);
    expect(pickerSource).toMatch(/addCollectionProject/);
    expect(pickerSource).toMatch(/searchProjectsForLink/);
  });
});
