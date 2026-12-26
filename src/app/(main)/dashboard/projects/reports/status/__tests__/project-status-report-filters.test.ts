import { describe, expect, it } from "vitest";
import {
  PROJECT_STATUS_REPORT_NONE,
  filterStatusReportRowsByStatus,
  formatProjectStatusLabel,
  matchesStatusReportFilter,
} from "../project-status-report-filters";
import type { ProjectStatusReportRow } from "../project-status-report-types";

function row(status: string | null): ProjectStatusReportRow {
  return {
    project_id: "1",
    project_name: "Test",
    project_code: "P-1",
    project_status: status,
    last_reported_at: null,
    last_status: null,
    last_note: null,
  };
}

describe("project status report status filter", () => {
  it("Alle zeigt jeden Status", () => {
    const rows = [row("ACTIVE"), row(null), row("ARCHIVED")];
    expect(filterStatusReportRowsByStatus(rows, "")).toHaveLength(3);
  });

  it("ACTIVE zeigt nur ACTIVE", () => {
    const rows = [row("ACTIVE"), row("active"), row("COMPLETED"), row(null), row("ARCHIVED")];
    const filtered = filterStatusReportRowsByStatus(rows, "ACTIVE");
    expect(filtered).toHaveLength(2);
    expect(filtered.every((r) => matchesStatusReportFilter(r, "ACTIVE"))).toBe(true);
  });

  it("COMPLETED zeigt nur COMPLETED", () => {
    const rows = [row("COMPLETED"), row("ACTIVE")];
    expect(filterStatusReportRowsByStatus(rows, "COMPLETED")).toEqual([rows[0]]);
  });

  it("ON_HOLD zeigt nur ON_HOLD", () => {
    const rows = [row("ON_HOLD"), row("on hold"), row("CANCELLED")];
    expect(filterStatusReportRowsByStatus(rows, "ON_HOLD")).toHaveLength(2);
  });

  it("CANCELLED zeigt nur CANCELLED", () => {
    const rows = [row("CANCELLED"), row("ACTIVE")];
    expect(filterStatusReportRowsByStatus(rows, "CANCELLED")).toEqual([rows[0]]);
  });

  it("Kein Status enthält leer und alle Nicht-Standard-Badges", () => {
    const rows = [row(null), row(""), row("ARCHIVED"), row("DRAFT"), row("ACTIVE"), row("COMPLETED")];
    const filtered = filterStatusReportRowsByStatus(rows, PROJECT_STATUS_REPORT_NONE);
    expect(filtered.map((r) => r.project_status)).toEqual([null, "", "ARCHIVED", "DRAFT"]);
  });
});

describe("formatProjectStatusLabel", () => {
  const labels = {
    ACTIVE: "Aktiv",
    ON_HOLD: "Pausiert",
  };

  it("übersetzt bekannte Status-Schlüssel", () => {
    expect(formatProjectStatusLabel("ON_HOLD", labels)).toBe("Pausiert");
    expect(formatProjectStatusLabel("on hold", labels)).toBe("Pausiert");
  });

  it("gibt unbekannte Werte unverändert zurück", () => {
    expect(formatProjectStatusLabel("DRAFT", labels)).toBe("DRAFT");
  });

  it("gibt null für leere Werte zurück", () => {
    expect(formatProjectStatusLabel(null, labels)).toBeNull();
    expect(formatProjectStatusLabel("", labels)).toBeNull();
  });
});
