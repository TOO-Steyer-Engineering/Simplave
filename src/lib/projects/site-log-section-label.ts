type SiteLogSectionLike = {
  label?: string | null;
  trade?: string | null;
  room?: string | null;
};

/** Anzeigename für Plan-Abschnitte — niemals die interne UUID. */
export function siteLogSectionLabel(
  section: SiteLogSectionLike,
  t: (key: string, vars?: Record<string, string | number>) => string,
  index = 0,
): string {
  const label = section.label?.trim();
  if (label) return label;
  const trade = section.trade?.trim();
  if (trade) return trade;
  const room = section.room?.trim();
  if (room) return room;
  return t("projects.siteLog.plan.sectionNumbered", { n: index + 1 });
}
