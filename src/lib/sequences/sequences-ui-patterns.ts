import {
  LIST_TABLE_CLASS,
  LIST_TABLE_HEAD_CLASS,
} from "@/lib/ui/list-table-patterns";

/** Spaltenbreiten für Nummernkreis-Listen. */
export const SEQUENCE_LIST_COL_CLASS = {
  id: "w-[88px] min-w-[72px]",
  name: "w-[min(180px,16vw)] min-w-[120px]",
  type: "w-[min(128px,12vw)] min-w-[96px]",
  prefix: "w-[72px] min-w-[64px]",
  infix: "w-[72px] min-w-[64px]",
  padding: "w-[56px] min-w-[52px] text-center",
  reset: "w-[min(108px,10vw)] min-w-[88px]",
  next: "w-[56px] min-w-[52px] text-center",
  preview: "w-[min(168px,14vw)] min-w-[128px]",
  status: "w-[84px] min-w-[72px] whitespace-nowrap",
  actions: "w-[96px] min-w-[88px]",
} as const;

export const SEQUENCE_LIST_COL_WIDTHS = {
  id: 88,
  name: 180,
  type: 128,
  prefix: 72,
  infix: 72,
  padding: 56,
  reset: 108,
  next: 56,
  preview: 168,
  status: 84,
  actions: 96,
} as const;

export const SEQUENCE_LIST_COL_MIN_WIDTHS = {
  id: 72,
  name: 120,
  type: 96,
  prefix: 64,
  infix: 64,
  padding: 52,
  reset: 88,
  next: 52,
  preview: 128,
  status: 72,
  actions: 88,
} as const;

export const SEQUENCE_LIST_TABLE_CLASS = LIST_TABLE_CLASS;
export const SEQUENCE_LIST_HEAD_CLASS = LIST_TABLE_HEAD_CLASS;
