import { describe, expect, it } from "vitest";
import {
  buildEmployeeFolderKey,
  employeeDocumentStoragePath,
  isEmployeeDocumentCategory,
} from "../employee-document-storage";

describe("employee-document-storage", () => {
  it("baut einen stabilen Ordnerschlüssel aus Personalnr. und Name", () => {
    expect(
      buildEmployeeFolderKey({
        id: "e9bb9c50-abe8-4276-9743-d09b1d7eaba4",
        employee_number: "MA-1001",
        first_name: "Sandra",
        last_name: "Hoffmann",
      }),
    ).toBe("MA-1001_Hoffmann_Sandra");
  });

  it("legt den Pfad unter Personal/ ab", () => {
    expect(
      employeeDocumentStoragePath({
        id: "e9bb9c50-abe8-4276-9743-d09b1d7eaba4",
        employee_number: "MA-1001",
        first_name: "Sandra",
        last_name: "Hoffmann",
      }),
    ).toBe("Personal/MA-1001_Hoffmann_Sandra");
  });

  it("kennt Dokumentkategorien", () => {
    expect(isEmployeeDocumentCategory("CERTIFICATE")).toBe(true);
    expect(isEmployeeDocumentCategory("nope")).toBe(false);
  });
});
