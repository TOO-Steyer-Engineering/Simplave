import type { AreaCreateKey } from "@/lib/shell/area-create-types";

export type AreaCreateAction = {
  id: string;
  areaKey: AreaCreateKey;
  labelKey: string;
  permissionAnyOf: readonly string[];
};

export function filterAreaCreateActions(
  actions: readonly AreaCreateAction[],
  granted: ReadonlySet<string>,
): AreaCreateAction[] {
  return actions.filter(
    (action) =>
      action.permissionAnyOf.length === 0 ||
      action.permissionAnyOf.some((key) => granted.has(key)),
  );
}
