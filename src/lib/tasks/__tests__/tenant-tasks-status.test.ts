import { describe, expect, it } from "vitest";
import {
  TENANT_TASK_STATUS_SEED,
  activeStatusKeys,
  assertStatusInCatalog,
  catalogStatusKind,
  displayTaskStatusLabel,
  defaultCreateStatus,
  firstActiveStatusKey,
  isActiveCatalogStatus,
  validateDeleteStatus,
  validateReorderKeys,
  validateStatusLabel,
} from "../tenant-task-status-catalog";
import { isActiveTenantTaskStatus, TENANT_TASK_STATUSES } from "../tenant-tasks-types";

const seed = [...TENANT_TASK_STATUS_SEED];

describe("Aufgabenstatus-Katalog", () => {
  it("seed enthaelt die sieben Keys in Kanban-Reihenfolge", () => {
    expect(TENANT_TASK_STATUS_SEED.map((s) => s.statusKey)).toEqual([...TENANT_TASK_STATUSES]);
  });

  it("erkennt kind und aktiv ueber den Katalog", () => {
    expect(catalogStatusKind("open", seed)).toBe("active");
    expect(catalogStatusKind("done", seed)).toBe("done");
    expect(isActiveCatalogStatus("question", seed)).toBe(true);
    expect(isActiveCatalogStatus("cancelled", seed)).toBe(false);
    expect(isActiveCatalogStatus("archived", seed)).toBe(false);
  });

  it("liefert den ersten aktiven Key nach sortOrder", () => {
    expect(firstActiveStatusKey(seed)).toBe("open");
    expect(firstActiveStatusKey(seed.filter((s) => s.statusKey !== "open"))).toBe("in_progress");
    expect(firstActiveStatusKey(seed.filter((s) => s.kind !== "active"))).toBeNull();
    expect(defaultCreateStatus(seed)).toBe("open");
    expect(defaultCreateStatus(seed.filter((s) => s.kind !== "active"))).toBeNull();
  });

  it("activeStatusKeys sind echte Teilmenge", () => {
    const active = activeStatusKeys(seed);
    expect(active).not.toContain("done");
    expect(active).not.toContain("cancelled");
    expect(active.length).toBe(5);
  });
});

describe("Katalog-Mutationen", () => {
  it("lehnt leeres Label ab und trimmt", () => {
    expect(validateStatusLabel("  ").ok).toBe(false);
    expect(validateStatusLabel("  Review  ")).toEqual({ ok: true, label: "Review" });
    expect(validateStatusLabel("x".repeat(81)).ok).toBe(false);
  });

  it("verbietet Loeschen von done/cancelled und des letzten active", () => {
    expect(validateDeleteStatus("done", "open", seed).error).toBe("system");
    expect(validateDeleteStatus("cancelled", "open", seed).error).toBe("system");
    const onlyOneActive = seed.filter((s) => s.kind !== "active" || s.statusKey === "open");
    expect(validateDeleteStatus("open", "done", onlyOneActive).error).toBe("last_active");
  });

  it("verbietet Ziel = Quelle und unbekanntes Ziel", () => {
    expect(validateDeleteStatus("question", "question", seed).error).toBe("same_target");
    expect(validateDeleteStatus("question", "nope", seed).error).toBe("invalid_target");
    expect(validateDeleteStatus("nope", "open", seed).error).toBe("not_found");
  });

  it("erlaubt Retarget von question nach open", () => {
    expect(validateDeleteStatus("question", "open", seed)).toEqual({ ok: true });
  });

  it("Reorder muss exakte Permutation sein", () => {
    const keys = seed.map((s) => s.statusKey);
    expect(validateReorderKeys([...keys].reverse(), seed)).toEqual({ ok: true });
    expect(validateReorderKeys(keys.slice(1), seed).error).toBe("not_permutation");
  });
});

describe("displayTaskStatusLabel", () => {
  it("nutzt i18n für Standard-Status, Katalog-Label bei Umbenennung", () => {
    const t = (key: string) => (key === "dashboard.tasks.status.open" ? "Открыта" : key);
    expect(displayTaskStatusLabel("open", seed, t)).toBe("Открыта");
    expect(
      displayTaskStatusLabel(
        "open",
        [{ statusKey: "open", label: "Backlog", sortOrder: 10, kind: "active" }],
        t,
      ),
    ).toBe("Backlog");
    expect(
      displayTaskStatusLabel("custom", [{ statusKey: "custom", label: "Sondertest", sortOrder: 1, kind: "active" }], t),
    ).toBe("Sondertest");
    expect(displayTaskStatusLabel("open", [], t)).toBe("Открыта");
  });
});

describe("isActiveTenantTaskStatus", () => {
  it("nutzt Katalog wenn übergeben", () => {
    expect(isActiveTenantTaskStatus("open", seed)).toBe(true);
    expect(isActiveTenantTaskStatus("done", seed)).toBe(false);
    expect(isActiveTenantTaskStatus("review", [{ statusKey: "review", label: "Review", sortOrder: 1, kind: "active" }])).toBe(
      true,
    );
  });

  it("fällt auf Seed-Liste ohne Katalog zurück", () => {
    expect(isActiveTenantTaskStatus("open")).toBe(true);
    expect(isActiveTenantTaskStatus("done")).toBe(false);
  });
});

describe("assertStatusInCatalog", () => {
  it("erkennt Seed-Keys und lehnt unbekannte ab", () => {
    expect(assertStatusInCatalog("open", seed)).toBe(true);
    expect(assertStatusInCatalog("nope", seed)).toBe(false);
  });
});
