/** Spaltenbreiten Projekt-Berichte (nur Resize, kein Spalten-Picker). */
export const PROJECT_STATUS_REPORT_COL_WIDTHS = {
  code: 80,
  name: 180,
  status: 132,
  lastReport: 140,
  lastStatus: 110,
  note: 240,
} as const;

export const PROJECT_STATUS_REPORT_COL_MIN_WIDTHS = {
  code: 64,
  name: 120,
  status: 124,
  lastReport: 88,
  lastStatus: 88,
  note: 96,
} as const;

export const PROJECT_MILESTONES_REPORT_COL_WIDTHS = {
  code: 96,
  name: 200,
  milestone: 240,
  due: 108,
  overdue: 100,
} as const;

export const PROJECT_MILESTONES_REPORT_COL_MIN_WIDTHS = {
  code: 64,
  name: 120,
  milestone: 120,
  due: 88,
  overdue: 88,
} as const;
