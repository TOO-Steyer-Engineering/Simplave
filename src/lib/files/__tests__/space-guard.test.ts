import { describe, expect, it } from "vitest";

import { FILES_CASES_SPACE_ID } from "../cases-space";
import { FILES_OUTGOING_SPACE_ID } from "../outgoing-space";
import { assertDriveAllowed, FilesAccessError, isTenantBoundDrive } from "../space-guard";

describe("assertDriveAllowed", () => {
  it("lässt eine Kennung durch, die in der Liste steht", () => {
    expect(() => assertDriveAllowed("d1", [{ id: "d1" }, { id: "d2" }])).not.toThrow();
  });

  it("weist eine fremde Kennung ab", () => {
    expect(() => assertDriveAllowed("fremd", [{ id: "d1" }])).toThrow(FilesAccessError);
  });

  it("weist bei leerer Liste ab", () => {
    expect(() => assertDriveAllowed("d1", [])).toThrow(
      expect.objectContaining({ code: "not_found" }),
    );
  });

  it("meldet fehlenden Zugriff und fehlende Existenz gleich", () => {
    // Sonst waere die Kennung ein Existenz-Orakel fuer fremde Spaces.
    let missing: unknown;
    let foreign: unknown;
    try {
      assertDriveAllowed("d9", []);
    } catch (error) {
      missing = error;
    }
    try {
      assertDriveAllowed("d9", [{ id: "d1" }]);
    } catch (error) {
      foreign = error;
    }
    expect((missing as FilesAccessError).code).toBe((foreign as FilesAccessError).code);
  });

  it("weist eine leere Kennung ab", () => {
    // Der Graph-Client laesst Eintraege ohne Kennung fallen, die Erlaubnisliste
    // kann also kein "" enthalten. Ohne diesen Fall waere unbelegt, dass eine
    // leere Kennung aus dem Browser nicht durchkommt.
    expect(() => assertDriveAllowed("", [{ id: "d1" }])).toThrow(FilesAccessError);
  });

  it("weist die synthetische Freigaben-Kennung auch in der Liste ab", () => {
    expect(() =>
      assertDriveAllowed(FILES_OUTGOING_SPACE_ID, [{ id: FILES_OUTGOING_SPACE_ID }]),
    ).toThrow(expect.objectContaining({ code: "not_found" }));
  });

  it("weist die synthetische Vorgaenge-Kennung auch in der Liste ab", () => {
    expect(() =>
      assertDriveAllowed(FILES_CASES_SPACE_ID, [{ id: FILES_CASES_SPACE_ID }]),
    ).toThrow(expect.objectContaining({ code: "not_found" }));
  });

  it("laesst die Kennung einer eingehenden Freigabe durch", () => {
    // Eingehende Freigaben tragen die Kennung des virtuellen Shares-Behaelters.
    // listMyDrives filtert diesen Eintrag als Listenhygiene heraus -- wer daraus
    // ableitet, die Kennung sei unerlaubt, und die Erlaubnisliste auf
    // listMyDrives verkuerzt, sperrt jede eingehende Freigabe aus. Die
    // Erlaubnisliste ist die Vereinigung aus eigenen Spaces und Freigaben.
    const shares = "a0ca6a90-a365-4782-871e-d44447bbc668$a0ca6a90-a365-4782-871e-d44447bbc668";
    expect(() =>
      assertDriveAllowed(shares, [{ id: "eigener-space" }, { id: shares }]),
    ).not.toThrow();
  });
});

describe("isTenantBoundDrive", () => {
  const personal = { id: "p", driveType: "personal" };
  const project = { id: "u", driveType: "project" };
  const mountpoint = { id: "s", driveType: "mountpoint" };
  const allowed = [personal, project, mountpoint];

  it("bindet einen Projekt-Space an einen Mandanten", () => {
    expect(isTenantBoundDrive("u", allowed)).toBe(true);
  });

  it("bindet den persoenlichen Space nicht", () => {
    // Er gehoert der Person und wandert mit ihr durch jeden Mandanten. Wer ihn
    // mit einklammert, sperrt jede Person aus ihrer eigenen Ablage aus.
    expect(isTenantBoundDrive("p", allowed)).toBe(false);
  });

  it("bindet eine eingehende Freigabe nicht", () => {
    // Ihre Grenze hat die freigebende Seite gezogen; die Kennung ist die des
    // Shares-Behaelters und steht in keiner `files.tenant_spaces`-Zeile.
    expect(isTenantBoundDrive("s", allowed)).toBe(false);
  });

  it("bindet einen Space ohne benannte Art", () => {
    // Die Liste nennt das Unverdaechtige: eine Antwort ohne `driveType` faellt
    // damit auf die strengere Seite, statt an der Klammer vorbeizulaufen.
    expect(isTenantBoundDrive("x", [{ id: "x", driveType: "" }])).toBe(true);
  });

  it("sagt zu einer Kennung, die nicht in der Liste steht, nichts aus", () => {
    // Die Erlaubnis entscheidet `assertDriveAllowed`, und die kommt zuerst.
    expect(isTenantBoundDrive("fremd", allowed)).toBe(false);
  });
});
