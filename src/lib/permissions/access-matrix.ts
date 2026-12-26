/**
 * Module permission matrix for access management UI.
 * Row order follows the current sidebar IA (Alltag children, then top-level hubs).
 */

export type ModuleAccessLevel = "read" | "write" | "manage";

export type AccessModuleDef = {
  id: string;
  labelKey: string;
  levels: ModuleAccessLevel[];
  /** Override permission key for a level (e.g. chat.use). */
  levelKeys?: Partial<Record<ModuleAccessLevel, string>>;
};

export type AccessMatrixRow =
  | { type: "group"; id: string; labelKey: string }
  | { type: "module"; module: AccessModuleDef; indent: 0 | 1 };

/** Feste Spalten der Access-Matrix — fehlende Stufen bleiben leer, damit write unter write steht. */
export const ACCESS_MATRIX_LEVELS: ModuleAccessLevel[] = ["read", "write", "manage"];

const ALLTAG_MODULES: AccessModuleDef[] = [
  { id: "mail", labelKey: "nav.mail", levels: ["read", "write", "manage"] },
  { id: "calendar", labelKey: "nav.mailCalendar", levels: ["read", "write"] },
  { id: "notifications", labelKey: "nav.internalAnnouncements", levels: ["write"] },
  { id: "notes", labelKey: "nav.notes", levels: ["read", "write", "manage"] },
  { id: "collections", labelKey: "nav.collections", levels: ["read", "write", "manage"] },
  { id: "files", labelKey: "nav.files", levels: ["read", "write", "manage"] },
  {
    id: "chat",
    labelKey: "dashboard.internalChat.navLabel",
    levels: ["write"],
    levelKeys: { write: "chat.use" },
  },
];

const HUB_MODULES: AccessModuleDef[] = [
  { id: "crm", labelKey: "nav.crm", levels: ["read", "write", "manage"] },
  { id: "projects", labelKey: "nav.projects", levels: ["read", "write", "manage"] },
  { id: "finance", labelKey: "nav.finance", levels: ["read", "write", "manage"] },
  { id: "inventory", labelKey: "nav.inventory", levels: ["read", "write", "manage"] },
  { id: "hr", labelKey: "nav.modules.personnel", levels: ["read", "write", "manage"] },
  { id: "documents.platform", labelKey: "nav.documentsPlatform", levels: ["read", "manage"] },
];

export const ACCESS_MATRIX_ROWS: AccessMatrixRow[] = [
  { type: "group", id: "alltag", labelKey: "nav.alltag" },
  ...ALLTAG_MODULES.map((module) => ({ type: "module" as const, module, indent: 1 as const })),
  ...HUB_MODULES.map((module) => ({ type: "module" as const, module, indent: 0 as const })),
];

export const ACCESS_MODULES: AccessModuleDef[] = ACCESS_MATRIX_ROWS.flatMap((row) =>
  row.type === "module" ? [row.module] : [],
);

export function accessMatrixCellLevels(
  mod: AccessModuleDef,
): Array<ModuleAccessLevel | null> {
  return ACCESS_MATRIX_LEVELS.map((level) => (mod.levels.includes(level) ? level : null));
}

export function modulePermissionKey(
  moduleId: string,
  level: ModuleAccessLevel,
  levelKeys?: Partial<Record<ModuleAccessLevel, string>>,
): string {
  return levelKeys?.[level] ?? `${moduleId}.${level}`;
}

export type UserAccessRow = {
  permission_key: string;
  permission_id: string;
  granted: boolean;
  source: "role" | "override_grant" | "override_deny" | "none";
};

export function accessForModule(
  rows: UserAccessRow[],
  moduleId: string,
  level: ModuleAccessLevel,
  levelKeys?: Partial<Record<ModuleAccessLevel, string>>,
): UserAccessRow | undefined {
  const key = modulePermissionKey(moduleId, level, levelKeys);
  return rows.find((r) => r.permission_key === key);
}
