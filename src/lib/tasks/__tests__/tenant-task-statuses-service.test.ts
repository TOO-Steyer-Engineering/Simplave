import { describe, expect, it } from "vitest";
import {
  TENANT_TASK_STATUS_SEED,
} from "../tenant-task-status-catalog";
import {
  catalogRowsOrThrow,
  completedAtForStatus,
  mapStatusCatalogRow,
} from "../tenant-task-statuses-service";

describe("tenant-task-statuses-service", () => {
  it("setzt completed_at nur bei kind=done", () => {
    const catalog = [...TENANT_TASK_STATUS_SEED];
    expect(completedAtForStatus("done", catalog, "t0")).toBe("t0");
    expect(completedAtForStatus("open", catalog, "t0")).toBeNull();
    expect(completedAtForStatus("review", catalog, "t0")).toBeNull();
  });

  it("mappt DB-Zeilen", () => {
    expect(
      mapStatusCatalogRow({
        status_key: "review",
        label: "Review",
        sort_order: 55,
        kind: "active",
      }),
    ).toEqual({ statusKey: "review", label: "Review", sortOrder: 55, kind: "active" });
  });

  describe("catalogRowsOrThrow", () => {
    it("wirft bei Query-Fehler", () => {
      expect(() => catalogRowsOrThrow({ message: "permission denied" }, null)).toThrow(
        "permission denied",
      );
    });

    it("liefert leeres Array bei null data ohne Fehler", () => {
      expect(catalogRowsOrThrow(null, null)).toEqual([]);
    });

    it("liefert Zeilen bei Erfolg", () => {
      const rows = [{ status_key: "open" }];
      expect(catalogRowsOrThrow(null, rows)).toBe(rows);
    });
  });
});
