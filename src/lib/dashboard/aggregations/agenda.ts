export type AgendaEvent = {
  id: string;
  subject: string;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  location: string | null;
};

type RawAgendaRow = {
  id?: unknown;
  subject?: unknown;
  starts_at?: unknown;
  ends_at?: unknown;
  all_day?: unknown;
  location?: unknown;
};

/** Normalisiert rohe Event-Zeilen: ohne gültiges starts_at raus, aufsteigend sortiert, auf `limit` gekürzt. */
export function normalizeAgendaEvents(rows: RawAgendaRow[], limit = 8): AgendaEvent[] {
  return rows
    .filter((r) => typeof r.starts_at === "string" && (r.starts_at as string).length > 0)
    .map((r) => ({
      id: String(r.id ?? ""),
      subject: String(r.subject ?? "").trim(),
      starts_at: r.starts_at as string,
      ends_at: typeof r.ends_at === "string" ? r.ends_at : null,
      all_day: Boolean(r.all_day),
      location: typeof r.location === "string" ? r.location : null,
    }))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .slice(0, Math.max(0, limit));
}
