import { describe, expect, it } from "vitest";

import { buildProjectMailCopyPath } from "../project-mail-copy-path";

describe("buildProjectMailCopyPath", () => {
  it("baut den oCIS-Zielpfad mit sanitizeFolderKey und UTC-Datum", () => {
    expect(
      buildProjectMailCopyPath({
        projectName: "Haus A/B",
        receivedAt: new Date("2026-08-28T12:00:00Z"),
        subject: "Angebot  **  v2",
        fileName: "x.xlsx",
      }),
    ).toBe("Projekte/Haus-A-B-Intern/Mail/2026-08-28-Angebot-v2/x.xlsx");
  });

  it("ersetzt Schrägstriche im Dateinamen gegen Path-Traversal", () => {
    expect(
      buildProjectMailCopyPath({
        projectName: "P1",
        receivedAt: new Date("2026-01-01T00:00:00Z"),
        subject: "Test",
        fileName: "a/b\\c.pdf",
      }),
    ).toBe("Projekte/P1-Intern/Mail/2026-01-01-Test/a-b-c.pdf");
  });
});
