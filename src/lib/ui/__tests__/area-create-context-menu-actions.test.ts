import { describe, expect, it, vi } from "vitest";

import {
  areaCreateToMenuActions,
  mergeRowAndCreateMenuActions,
} from "@/lib/ui/area-create-context-menu-actions";

describe("areaCreateToMenuActions", () => {
  it("maps area create actions to context-menu items", () => {
    const openAction = vi.fn();
    const actions = areaCreateToMenuActions(
      [
        {
          id: "lager.article",
          areaKey: "lager",
          labelKey: "inventory.createArticle",
          permissionAnyOf: ["inventory.write"],
        },
      ],
      (key) => key,
      openAction,
    );

    expect(actions).toEqual([
      {
        id: "create:lager.article",
        label: "inventory.createArticle",
        onSelect: expect.any(Function),
      },
    ]);
    actions[0]?.onSelect?.();
    expect(openAction).toHaveBeenCalledWith("lager.article");
  });
});

describe("mergeRowAndCreateMenuActions", () => {
  it("returns create actions when the row has none", () => {
    const create = [{ id: "create:lager.article", label: "Artikel anlegen" }];
    expect(mergeRowAndCreateMenuActions([], create)).toEqual(create);
  });

  it("keeps row actions when there is nothing to create", () => {
    const rows = [{ id: "edit", label: "Bearbeiten" }];
    expect(mergeRowAndCreateMenuActions(rows, [])).toEqual(rows);
  });

  it("appends create actions after row actions with a separator", () => {
    const merged = mergeRowAndCreateMenuActions(
      [{ id: "edit", label: "Bearbeiten" }],
      [
        { id: "create:lager.article", label: "Artikel anlegen" },
        { id: "create:lager.warehouse", label: "Lager anlegen" },
      ],
    );
    expect(merged).toEqual([
      { id: "edit", label: "Bearbeiten" },
      { id: "create:lager.article", label: "Artikel anlegen", separatorBefore: true },
      { id: "create:lager.warehouse", label: "Lager anlegen" },
    ]);
  });
});
