function toIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * ISO-Datumsspanne [heute .. heute+days] (UTC), inklusive beider Enden.
 * Für „fällig in den nächsten N Tagen“-KPIs.
 */
export function upcomingRange(now: Date = new Date(), days = 14): { start: string; end: string } {
  const start = toIso(now);
  const end = toIso(new Date(now.getTime() + days * 24 * 60 * 60 * 1000));
  return { start, end };
}
