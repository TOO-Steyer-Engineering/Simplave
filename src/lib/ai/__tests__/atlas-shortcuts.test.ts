import { describe, expect, it } from "vitest";

import {
  ATLAS_SHORTCUT_GROUPS,
  ATLAS_SHORTCUTS,
  getAtlasShortcut,
  getAtlasShortcutsForGroup,
  shortcutToClassifiedIntent,
} from "../atlas-shortcuts";

describe("atlas-shortcuts", () => {
  it("maps shortcut to structured intent", () => {
    const shortcut = getAtlasShortcut("open_dunnings");
    expect(shortcut?.kind).toBe("research");
    const intent = shortcutToClassifiedIntent(shortcut!);
    expect(intent.kind).toBe("research");
    expect(intent.domains).toContain("dunning");
    expect(intent.confidence).toBe(1);
  });

  it("maps create shortcuts to document_create", () => {
    expect(shortcutToClassifiedIntent(getAtlasShortcut("create_invoice")!).kind).toBe(
      "document_create",
    );
    expect(shortcutToClassifiedIntent(getAtlasShortcut("create_order")!).documentType).toBe(
      "order",
    );
  });

  it("groups shortcuts for UI tabs", () => {
    expect(ATLAS_SHORTCUT_GROUPS).toContain("projects");
    expect(getAtlasShortcutsForGroup("projects").map((s) => s.id)).toContain("overdue_milestones");
    expect(getAtlasShortcutsForGroup("finance").length).toBeGreaterThan(5);
    expect(ATLAS_SHORTCUTS.length).toBeGreaterThanOrEqual(17);
  });

  it("bietet eine Alltag-Gruppe mit Mail, Aufgaben, Notizen und Kalender", () => {
    expect(ATLAS_SHORTCUT_GROUPS).toContain("everyday");
    const ids = getAtlasShortcutsForGroup("everyday").map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(["open_mail", "open_tasks", "open_notes", "open_calendar"]));
  });
});
