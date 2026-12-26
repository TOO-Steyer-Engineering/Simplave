import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const pageSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../page.tsx"),
  "utf8",
);

describe("Support ticket detail route", () => {
  it("öffnet das Ticket als Popup statt die Listen-Zurück-Zeile", () => {
    expect(pageSource).toMatch(/SupportTicketRouteOpener/);
    expect(pageSource).not.toMatch(/back_to_list/);
    expect(pageSource).not.toMatch(/Zurück zur Ticketliste/);
  });
});
