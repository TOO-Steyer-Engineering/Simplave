/** Feste Spaltenbreiten für Aufgabenlisten (wie Projekt-Browse). */
import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

export const TASKS_LIST_TABLE_CLASS = LIST_TABLE_CLASS;

export const TASKS_LIST_COL_CLASS = {
  id: "w-[96px]",
  name: "w-[min(220px,18vw)]",
  priority: "w-[88px] whitespace-nowrap",
  assignee: "w-[min(140px,12vw)]",
  start: "w-[148px] whitespace-nowrap",
  due: "w-[148px] whitespace-nowrap",
  linked: "w-[min(160px,14vw)]",
  // Breit genug für das längste Status-Label („Wartet auf Antwort").
  status: "w-[140px] whitespace-nowrap",
  tags: "w-[min(160px,14vw)]",
  files: "w-[56px] whitespace-nowrap",
} as const;

export const TASKS_LIST_COL_WIDTHS = {
  id: 96,
  name: 220,
  priority: 88,
  assignee: 140,
  start: 148,
  due: 148,
  linked: 160,
  status: 140,
  tags: 160,
  files: 56,
} as const;

export const TASKS_LIST_COL_MIN_WIDTHS = {
  id: 64,
  name: 120,
  priority: 72,
  assignee: 96,
  start: 120,
  due: 120,
  linked: 100,
  status: 96,
  tags: 96,
  files: 48,
} as const;
