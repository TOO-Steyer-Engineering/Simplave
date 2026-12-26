/** Mindesthöhe einer Ressourcenzeile (wie alter Split-Kalender). */
export const DEFAULT_ROW_MIN_HEIGHT = 48;

/** Wochenansicht: feste Spalte statt Library-Default `16%` (~90px auf dem Handy). */
export const PLANNING_WEEK_RESOURCE_TABLE_WIDTH_PX = 176;

/**
 * react-big-schedule setzt den Scroll-Viewport (Parent von `.scheduler-content` /
 * `.scheduler-bg`) auf overflow-y: auto und height = verfügbare Fläche.
 * Wird die einzige Zeile auf genau diese Höhe gesetzt, übersteht die Tabelle
 * (Rahmen, Event-Margins) den Viewport um wenige Pixel und erzeugt eine
 * nutzlose Scrollbar — besonders in „Meine Planung“.
 */
export const SINGLE_ROW_OVERFLOW_SLACK_PX = 8;

export function resolveSingleRowMinHeight(contentHeightPx: number): number {
  return Math.max(160, Math.floor(contentHeightPx) - SINGLE_ROW_OVERFLOW_SLACK_PX);
}

/**
 * Verfügbare Content-Höhe für die Einzelzeilen-Füllung.
 *
 * Wichtig: `.scheduler-content` folgt nur der Event-Zeile (`event-container` /
 * `nonAgendaSlotMinHeight`). Nach dem Floor von 160px wäre jede weitere Messung
 * dort > 48px und würde den Parent-Fallback dauerhaft überspringen (Lock).
 *
 * `.scheduler-bg` ist in der Library absolut auf den Viewport gestreckt und
 * trägt die volle verfügbare Höhe — das ist die richtige Messquelle.
 */
export function measureSingleRowViewportHeightPx(args: {
  parentClientHeight: number;
  headerHeightPx: number;
  schedulerBgClientHeight: number;
  /** Nur zur Dokumentation / Regression — darf die Höhe nicht bestimmen. */
  schedulerContentClientHeight?: number;
}): number {
  void args.schedulerContentClientHeight;
  if (args.schedulerBgClientHeight > 0) {
    return args.schedulerBgClientHeight;
  }
  return Math.max(0, args.parentClientHeight - args.headerHeightPx);
}
