/** @vitest-environment jsdom */

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LegalDocumentContent } from "../LegalDocumentContent";

describe("LegalDocumentContent tables", () => {
  it("renders two-column legal tables with matching column counts", () => {
    const markdown = [
      "## 5. Zwecke und Rechtsgrundlagen (EU)",
      "",
      "| Zweck | Rechtsgrundlage |",
      "|---|---|",
      "| Bereitstellung des Vertrags | Art. 6 Abs. 1 lit. b DSGVO |",
      "",
      "## 7. Empfänger / Auftragsverarbeiter",
      "",
      "| Komponente | Betrieb |",
      "|---|---|",
      "| PostgreSQL (Datenbank) | lokal (On-Premises) |",
      "| oCIS / ownCloud Infinite Scale (Dateiablage) | lokal (On-Premises) |",
      "",
      "| Dienst | Standort |",
      "|---|---|",
      "| Freedom Pay — Lizenzabrechnung | Kasachstan |",
    ].join("\n");

    render(
      <LegalDocumentContent title="Datenschutzerklärung" contentMarkdown={markdown} showTitle={false} />,
    );

    const tables = screen.getAllByRole("table");
    expect(tables).toHaveLength(3);

    expect(within(tables[0]).getAllByRole("columnheader")).toHaveLength(2);
    expect(within(tables[1]).getAllByRole("columnheader")).toHaveLength(2);
    expect(within(tables[2]).getAllByRole("columnheader")).toHaveLength(2);

    expect(within(tables[0]).getByRole("columnheader", { name: "Rechtsgrundlage" })).toBeTruthy();
    expect(within(tables[1]).getByRole("columnheader", { name: "Betrieb" })).toBeTruthy();
    expect(within(tables[1]).getByText("oCIS / ownCloud Infinite Scale (Dateiablage)")).toBeTruthy();
  });
});
